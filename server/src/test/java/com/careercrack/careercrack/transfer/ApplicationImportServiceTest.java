package com.careercrack.careercrack.transfer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.mockito.AdditionalAnswers.returnsFirstArg;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ServerBusyException;
import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import com.careercrack.careercrack.user.User;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.PlatformTransactionManager;

@ExtendWith(OutputCaptureExtension.class)
class ApplicationImportServiceTest {

    @Test
    void aRowTheDatabaseRefusesIsLoggedWithoutTheValuesInIt(CapturedOutput output) throws Exception {
        importARowFailingWith(new DataIntegrityViolationException(
                "Key (name)=(Initech) already exists.", new SQLException("Key (name)=(Initech)", "23505")));

        assertThat(output.getAll())
                .contains("Import row 2 could not be saved", DataIntegrityViolationException.class.getName(), "23505")
                .doesNotContain("Initech");
    }

    @Test
    void aRowThatFailsForAnotherReasonIsLoggedInFull(CapturedOutput output) throws Exception {
        importARowFailingWith(new IllegalStateException("the converter broke"));

        assertThat(output.getAll()).contains("Import row 2 could not be saved", "the converter broke");
    }

    private static void importARowFailingWith(RuntimeException failure) throws Exception {
        CsvImportReader reader = mock(CsvImportReader.class);
        ApplicationImportRow row = new ApplicationImportRow();
        row.setRowNumber(2);
        when(reader.read(any(), anyInt())).thenReturn(new ParsedImport(List.of(row), List.of()));
        ImportJobRepository jobs = mock(ImportJobRepository.class);
        when(jobs.save(any())).thenAnswer(returnsFirstArg());
        when(jobs.findById(any())).thenReturn(Optional.of(new ImportJob()));
        when(jobs.saveAndFlush(any())).thenAnswer(returnsFirstArg());
        CurrentUserService currentUser = mock(CurrentUserService.class);
        when(currentUser.getCurrentUser()).thenReturn(new User());
        PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
        // the row fails as it is saved
        when(transactions.getTransaction(any()))
                .thenReturn(null)
                .thenThrow(failure)
                .thenReturn(null);
        ApplicationImportService service = new ApplicationImportService(
                jobs,
                null,
                null,
                null,
                reader,
                null,
                null,
                mock(ImportJobMapper.class),
                new ImportProperties(),
                currentUser,
                transactions);
        MockMultipartFile file = new MockMultipartFile("file", "a.csv", "text/csv", "Company,Role title\n".getBytes());

        service.importFile(file, true);
    }

    @Test
    void anUploadThatWaitsTooLongIsToldThatTheServerIsBusy() throws Exception {
        // otherwise every waiting upload keeps a request thread until the ones before it are through
        CsvImportReader reader = mock(CsvImportReader.class);
        CountDownLatch reading = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(reader.read(any(), anyInt())).thenAnswer(call -> {
            reading.countDown();
            release.await();
            // ends the first import here, so that nothing needs a database
            throw new BadRequestException("stop");
        });
        CurrentUserService currentUser = mock(CurrentUserService.class);
        when(currentUser.getCurrentUser()).thenReturn(new User());
        ImportProperties properties = new ImportProperties();
        properties.setMaxWait(Duration.ofMillis(100));
        ApplicationImportService service = new ApplicationImportService(
                null, null, null, null, reader, null, null, null, properties, currentUser, null);
        MockMultipartFile file = new MockMultipartFile("file", "a.csv", "text/csv", "Company,Role title\n".getBytes());

        Thread first = Thread.ofPlatform().start(() -> {
            try {
                service.importFile(file, true);
            } catch (BadRequestException expected) {
                // the stop above
            }
        });
        try {
            assertThat(reading.await(5, TimeUnit.SECONDS)).isTrue();
            assertTimeoutPreemptively(
                    Duration.ofSeconds(10),
                    () -> assertThatThrownBy(() -> service.importFile(file, true))
                            .isInstanceOf(ServerBusyException.class)
                            .hasMessage("Another import is still running. Try again in a minute."));
        } finally {
            release.countDown();
            first.join();
        }
    }

    @Test
    void aSecondFileWaitsUntilTheRowsOfTheFirstAreSaved() throws Exception {
        // the rows of a large file stay in memory until they are saved, so reading is not the only part to queue
        CsvImportReader reader = mock(CsvImportReader.class);
        AtomicInteger running = new AtomicInteger();
        AtomicInteger most = new AtomicInteger();
        when(reader.read(any(), anyInt())).thenAnswer(call -> {
            most.accumulateAndGet(running.incrementAndGet(), Math::max);
            return new ParsedImport(List.of(), List.of());
        });
        ImportJobRepository jobs = mock(ImportJobRepository.class);
        when(jobs.save(any())).thenAnswer(returnsFirstArg());
        when(jobs.findById(any())).thenReturn(Optional.of(new ImportJob()));
        when(jobs.saveAndFlush(any())).thenAnswer(call -> {
            Thread.sleep(200);
            running.decrementAndGet();
            return call.getArgument(0);
        });
        CurrentUserService currentUser = mock(CurrentUserService.class);
        when(currentUser.getCurrentUser()).thenReturn(new User());
        ApplicationImportService service = new ApplicationImportService(
                jobs,
                null,
                null,
                null,
                reader,
                null,
                null,
                mock(ImportJobMapper.class),
                new ImportProperties(),
                currentUser,
                mock(PlatformTransactionManager.class));
        MockMultipartFile file = new MockMultipartFile("file", "a.csv", "text/csv", "Company,Role title\n".getBytes());

        var uploads = new ArrayList<Thread>();
        for (int i = 0; i < 3; i++) {
            uploads.add(Thread.ofPlatform().start(() -> service.importFile(file, true)));
        }
        for (Thread upload : uploads) {
            upload.join();
        }

        assertThat(most.get()).isEqualTo(1);
        // each one had its turn: a failure on a thread of its own would not fail the test
        verify(jobs, times(3)).saveAndFlush(any());
    }

    @Test
    void filesAreReadOneAtATimeSoTogetherTheyCannotFillTheMemory() throws Exception {
        CsvImportReader reader = mock(CsvImportReader.class);
        AtomicInteger reading = new AtomicInteger();
        AtomicInteger most = new AtomicInteger();
        when(reader.read(any(), anyInt())).thenAnswer(call -> {
            most.accumulateAndGet(reading.incrementAndGet(), Math::max);
            Thread.sleep(100);
            reading.decrementAndGet();
            // ends the import here, so that nothing needs a database
            throw new BadRequestException("stop");
        });
        CurrentUserService currentUser = mock(CurrentUserService.class);
        when(currentUser.getCurrentUser()).thenReturn(new User());
        ApplicationImportService service = new ApplicationImportService(
                null, null, null, null, reader, null, null, null, new ImportProperties(), currentUser, null);
        MockMultipartFile file = new MockMultipartFile("file", "a.csv", "text/csv", "Company,Role title\n".getBytes());

        var uploads = new ArrayList<Thread>();
        for (int i = 0; i < 4; i++) {
            uploads.add(Thread.ofPlatform().start(() -> {
                try {
                    service.importFile(file, true);
                } catch (BadRequestException expected) {
                    // the stop above
                }
            }));
        }
        for (Thread upload : uploads) {
            upload.join();
        }

        assertThat(most.get()).isEqualTo(1);
        verify(reader, times(4)).read(any(), anyInt());
    }
}
