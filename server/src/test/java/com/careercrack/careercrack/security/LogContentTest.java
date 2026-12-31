package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import com.careercrack.careercrack.user.User;
import com.careercrack.careercrack.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;

/** The log says who did something by the account's number. Names, addresses and typed text stay out of it. */
@ExtendWith(OutputCaptureExtension.class)
class LogContentTest extends ApiTest {

    @Autowired
    private UserRepository userRepository;

    @Test
    void registrationAndLoginAreLoggedByTheAccountsNumber(CapturedOutput output) throws Exception {
        int before = output.getAll().length();

        Account user = register();
        login(user.email(), PASSWORD).andExpect(status().isOk());

        assertThat(output.getAll().substring(before))
                .contains("User " + user.id() + " registered", "User " + user.id() + " logged in")
                .doesNotContain(user.username(), user.email());
    }

    @Test
    void aValueThatTheDatabaseRefusesIsNotLogged(CapturedOutput output) throws Exception {
        Account user = register();
        User second = new User();
        second.setFirstName("Second");
        second.setLastName("Account");
        second.setUsername(uniqueName());
        second.setEmail(user.email());
        second.setHashedPassword("unused");
        int before = output.getAll().length();

        assertThatThrownBy(() -> userRepository.saveAndFlush(second))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(output.getAll().substring(before)).doesNotContain(user.email());
    }

    @Test
    void takingATagOffAProblemDoesNotLogItsName(CapturedOutput output) throws Exception {
        Account user = register();
        String tag = "tag-" + uniqueName();
        String created = mockMvc.perform(post("/api/problems")
                        .header(HttpHeaders.AUTHORIZATION, user.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {"categoryId":%d,"title":"Tagged problem","tags":["%s"]}
                        """.formatted(categoryId(), tag)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        Number id = JsonPath.read(created, "$.id");
        int before = output.getAll().length();

        mockMvc.perform(delete("/api/problems/{id}/tags", id)
                        .param("name", tag)
                        .header(HttpHeaders.AUTHORIZATION, user.bearer()))
                .andExpect(status().isOk());

        assertThat(output.getAll().substring(before)).doesNotContain(tag);
    }

    private long categoryId() {
        return jdbc.sql("SELECT min(id) FROM careercrack.problem_categories")
                .query(Long.class)
                .single();
    }
}
