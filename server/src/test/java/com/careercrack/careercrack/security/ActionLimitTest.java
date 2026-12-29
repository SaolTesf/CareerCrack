package com.careercrack.careercrack.security;

import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Requests that cost a lot, or check a password, have a limit for each user. */
class ActionLimitTest extends ApiTest {

    @Test
    void passwordChangesAreLimited() throws Exception {
        Account user = register();

        for (int attempt = 1; attempt <= 10; attempt++) {
            changePassword(user, "not-the-password").andExpect(status().isBadRequest());
        }

        changePassword(user, PASSWORD).andExpect(status().isTooManyRequests());
    }

    @Test
    void importsAreLimitedForEachUser() throws Exception {
        Account user = register();
        Account other = register();

        // a file of the wrong kind is refused, and still counts
        for (int attempt = 1; attempt <= 20; attempt++) {
            importTextFile(user).andExpect(status().isBadRequest());
        }

        importTextFile(user).andExpect(status().isTooManyRequests());
        importTextFile(other).andExpect(status().isBadRequest());
    }

    @Test
    void exportsAndBackupsShareOneLimit() throws Exception {
        Account user = register();

        for (int attempt = 1; attempt <= 15; attempt++) {
            download(user, "/api/export/applications").andExpect(status().isOk());
            download(user, "/api/export/backup").andExpect(status().isOk());
        }

        download(user, "/api/export/applications").andExpect(status().isTooManyRequests());
        download(user, "/api/export/backup").andExpect(status().isTooManyRequests());
    }

    private ResultActions changePassword(Account user, String current)
            throws Exception {
        return mockMvc.perform(put("/api/users/me/password")
                .header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"currentPassword":"%s","newPassword":"an-even-better-battery"}
                        """.formatted(current)));
    }

    private ResultActions importTextFile(Account user) throws Exception {
        var file = new MockMultipartFile("file", "notes.txt", "text/plain", "x".getBytes(StandardCharsets.UTF_8));
        return mockMvc.perform(multipart("/api/imports").file(file)
                .header(HttpHeaders.AUTHORIZATION, user.bearer()));
    }

    private ResultActions download(Account user, String path) throws Exception {
        return mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, user.bearer()));
    }
}
