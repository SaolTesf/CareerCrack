package com.careercrack.careercrack.reminder;

import com.careercrack.careercrack.application.ApplicationEvent;
import com.careercrack.careercrack.application.ApplicationEventRepository;
import com.careercrack.careercrack.application.EventType;
import com.careercrack.careercrack.application.JobApplication;
import com.careercrack.careercrack.user.User;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sends the reminders that are due. It looks at every user, so it takes no user id and never uses the login.
 *
 * Each reminder is claimed in the database before it is sent, so several running copies of the app never send the same
 * one twice. If the send fails, the claim is given back and the next run tries again; a reminder that is more than
 * maxLateness late is skipped. Delivery is at most once: if the app is killed between the claim and the send,
 * that one reminder is lost.
 *
 * The database work is done in short transactions of its own, and never while talking to the mail server.
 */
@Slf4j
@Service
public class ReminderService {

    // times in the emails are UTC until users have a time zone setting
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern(
                    "EEEE, MMM d, yyyy 'at' HH:mm 'UTC'", Locale.ENGLISH)
            .withZone(ZoneOffset.UTC);

    private final ApplicationEventRepository eventRepository;
    private final ReminderProperties properties;
    private final List<ReminderSender> senders;
    private final TransactionTemplate transactions;
    private final Clock clock;

    @Autowired
    public ReminderService(
            ApplicationEventRepository eventRepository,
            ReminderProperties properties,
            List<ReminderSender> senders,
            PlatformTransactionManager transactionManager) {
        this(eventRepository, properties, senders, transactionManager, Clock.systemUTC());
    }

    // for tests: a fixed clock
    ReminderService(
            ApplicationEventRepository eventRepository,
            ReminderProperties properties,
            List<ReminderSender> senders,
            PlatformTransactionManager transactionManager,
            Clock clock) {
        this.eventRepository = eventRepository;
        this.properties = properties;
        this.senders = senders;
        this.transactions = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    /** Sends every reminder that is due right now. Returns how many were sent. */
    public int sendDueReminders() {
        // milliseconds only: the database stores less precision than an Instant, and the claim is looked up by equality
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        Instant earliest = now.minus(properties.getMaxLateness());

        List<DueReminder> due = transactions.execute(status -> loadDue(now, earliest));
        if (due == null || due.isEmpty()) {
            return 0;
        }
        ReminderSender sender = senders.stream()
                .filter(ReminderSender::isAvailable)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No reminder sender is available"));

        int sent = 0;
        for (DueReminder reminder : due) {
            if (deliver(sender, reminder)) {
                sent++;
            }
        }
        return sent;
    }

    // ---- steps ----

    // One short read transaction: load what is due and turn each reminder into a message, while its data is loaded.
    private List<DueReminder> loadDue(Instant now, Instant earliest) {
        Pageable page = PageRequest.of(0, Math.max(1, properties.getBatchSize()));
        List<DueReminder> due = new ArrayList<>();
        for (ApplicationEvent event : eventRepository.findDueReminders(now, earliest, page)) {
            try {
                due.add(new DueReminder(event.getId(), event.getRemindAt(), compose(event)));
            } catch (RuntimeException e) {
                // one broken event must not hold back the others
                log.warn("Skipping the reminder for event {}: {}", event.getId(), e.toString());
            }
        }
        return due;
    }

    // claim, send, and give the claim back if the send fails
    private boolean deliver(ReminderSender sender, DueReminder reminder) {
        Instant claimedAt = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        Integer claimed = transactions.execute(
                status -> eventRepository.claimReminder(reminder.eventId(), reminder.remindAt(), claimedAt));
        if (claimed == null || claimed == 0) {
            // another copy sent it, or it was ticked off or rescheduled since we looked
            return false;
        }
        try {
            sender.send(reminder.message());
            return true;
        } catch (RuntimeException e) {
            log.warn(
                    "The reminder for event {} could not be sent, it will be tried again: {}",
                    reminder.eventId(),
                    withoutAddresses(e.getMessage()));
            try {
                transactions.executeWithoutResult(
                        status -> eventRepository.releaseReminder(reminder.eventId(), claimedAt));
            } catch (RuntimeException releaseFailure) {
                log.error(
                        "Could not give back the claim on event {}; its reminder may be lost",
                        reminder.eventId(),
                        releaseFailure);
            }
            return false;
        }
    }

    // a mail server's refusal quotes the address it was for
    private static String withoutAddresses(String text) {
        return text == null ? null : text.replaceAll("\\S+@\\S+", "***");
    }

    // ---- the message ----

    private static ReminderMessage compose(ApplicationEvent event) {
        JobApplication application = event.getApplication();
        User user = application.getUser();
        String company = application.getCompany().getName();

        List<String> lines = new ArrayList<>();
        lines.add("Hi " + user.getFirstName() + ",");
        lines.add("");
        lines.add("This is a reminder from CareerCrack.");
        lines.add("");
        lines.add(event.getTitle());
        lines.add("Type: " + label(event.getEventType()));
        lines.add("When: " + WHEN.format(event.getEventAt()));
        if (event.getLocation() != null) {
            lines.add("Where: " + event.getLocation());
        }
        lines.add("Role: " + application.getRoleTitle() + " at " + company);
        if (event.getNotes() != null) {
            lines.add("");
            lines.add("Notes: " + event.getNotes());
        }
        String subject = truncate(oneLine("Reminder: " + event.getTitle() + " at " + company), 200);
        return new ReminderMessage(user.getEmail(), subject, String.join("\n", lines));
    }

    private static String label(EventType type) {
        return switch (type) {
            case FOLLOW_UP -> "Follow-up";
            case INTERVIEW -> "Interview";
            case ASSESSMENT -> "Assessment";
            case OFFER_DEADLINE -> "Offer deadline";
            case OTHER -> "Event";
        };
    }

    // The title is typed by the user and goes into an email header, so line breaks and other control characters are
    // replaced by spaces: otherwise a title could add headers of its own (for example a hidden Bcc).
    private static String oneLine(String text) {
        return text.replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", " ").strip();
    }

    private static String truncate(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max);
    }

    // everything the send needs, read while the data was loaded
    private record DueReminder(Long eventId, Instant remindAt, ReminderMessage message) {}
}
