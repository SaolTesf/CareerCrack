package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.test.web.servlet.ResultActions;

/** Deleting an account takes its records and its uploaded files, and nothing of anybody else's. */
class AccountDeletionFlowTest extends FlowTest {

    @Autowired
    private DataSource dataSource;

    @Value("${app.storage.directory}")
    private Path folder;

    @Test
    void deletingAnAccountRemovesItsFilesAndNoOneElses() throws Exception {
        Account leaving = register();
        Account staying = register();
        uploadDocument(leaving, "RESUME", "Resume");
        uploadDocument(leaving, "OTHER", "Transcript");
        uploadDocument(staying, "RESUME", "Resume");
        List<Path> theirs = filesOf(leaving);
        List<Path> others = filesOf(staying);
        assertThat(theirs).hasSize(2).allMatch(Files::exists);

        deleteAccount(leaving, PASSWORD).andExpect(status().isNoContent());

        assertThat(theirs).noneMatch(Files::exists);
        assertThat(others).hasSize(1).allMatch(Files::exists);
        assertThat(filesOf(staying)).isEqualTo(others);
        fetch(staying, "/api/users/" + staying.id());
        login(leaving.username(), PASSWORD).andExpect(status().isUnauthorized());
        // the token of the deleted account is not accepted any more
        deleteAccount(leaving, PASSWORD).andExpect(status().isUnauthorized());
    }

    @Test
    void aWrongPasswordDeletesNothing() throws Exception {
        Account user = register();
        uploadDocument(user, "RESUME", "Resume");
        List<Path> files = filesOf(user);

        deleteAccount(user, "not-" + PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is incorrect"));

        assertThat(files).hasSize(1).allMatch(Files::exists);
        assertThat(filesOf(user)).isEqualTo(files);
        login(user.username(), PASSWORD).andExpect(status().isOk());
    }

    @Test
    void anAccountIsNotDeletedWithoutItsPassword() throws Exception {
        Account user = register();

        sendJson(user, post("/api/users/me/delete"), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is required"));
        send(user, delete("/api/users/{id}", user.id())).andExpect(status().isMethodNotAllowed());

        send(user, get("/api/users/{id}", user.id())).andExpect(status().isOk());
    }

    @Test
    void passwordGuessesCountTogetherWithThoseOfThePasswordChange() throws Exception {
        Account user = register();
        for (int i = 0; i < 5; i++) {
            deleteAccount(user, "wrong-password").andExpect(status().isBadRequest());
            sendJson(user, put("/api/users/me/password"), """
                    {"currentPassword":"wrong-password","newPassword":"something-else-entirely"}
                    """).andExpect(status().isBadRequest());
        }

        deleteAccount(user, PASSWORD).andExpect(status().isTooManyRequests());
    }

    @Test
    void aFileSavedWhileTheAccountIsBeingDeletedGoesToo() throws Exception {
        Account user = register();
        Path file = folder.resolve(UUID.randomUUID().toString());
        Files.write(file, pdf("late"));

        try (Connection upload = dataSource.getConnection()) {
            upload.setAutoCommit(false);
            // an upload whose row is written but not saved yet
            try (PreparedStatement insert = upload.prepareStatement("""
                    INSERT INTO careercrack.documents (user_id, doc_type, name, file_name, storage_key)
                    VALUES (?, 'OTHER', 'Late', 'late.pdf', ?)
                    """)) {
                insert.setLong(1, user.id());
                insert.setString(2, file.getFileName().toString());
                insert.executeUpdate();
            }
            CompletableFuture<Void> deletion = CompletableFuture.runAsync(() -> {
                try {
                    deleteAccount(user, PASSWORD).andExpect(status().isNoContent());
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            });
            waitUntilSomethingWaitsForALock();
            upload.commit();
            upload.setAutoCommit(true);
            deletion.get(10, TimeUnit.SECONDS);
        }

        assertThat(file).doesNotExist();
    }

    private void waitUntilSomethingWaitsForALock() throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            if (jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted")
                            .query(Integer.class)
                            .single()
                    > 0) {
                return;
            }
            Thread.sleep(50);
        }
        throw new AssertionError("the deletion never had to wait for the upload");
    }

    private ResultActions deleteAccount(Account user, String password) throws Exception {
        return sendJson(user, post("/api/users/me/delete"), """
                {"password":"%s"}
                """.formatted(password));
    }

    private List<Path> filesOf(Account user) {
        return jdbc
                .sql("SELECT storage_key FROM careercrack.documents WHERE user_id = ? ORDER BY id")
                .param(user.id())
                .query(String.class)
                .list()
                .stream()
                .map(folder::resolve)
                .toList();
    }
}
