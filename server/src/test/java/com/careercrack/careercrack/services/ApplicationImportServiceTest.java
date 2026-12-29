package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.ImportProperties;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.models.User;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ApplicationImportServiceTest {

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
        ApplicationImportService service = new ApplicationImportService(null, null, null, null, reader, null, null,
                null, new ImportProperties(), currentUser, null);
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
    }
}
