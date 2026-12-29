package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.ChangePasswordRequest;
import com.careercrack.careercrack.dtos.UpdateUserRequest;
import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.exceptions.GlobalExceptionHandler;
import com.careercrack.careercrack.services.CurrentUserService;
import com.careercrack.careercrack.services.RateLimiter;
import com.careercrack.careercrack.services.UserService;
import org.junit.jupiter.api.AfterEach;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class UserControllerTest {

    private UserService userService;
    private MockMvc mockMvc;
    private LocalValidatorFactoryBean validator;

    @BeforeEach
    void setUp() {
        userService = mock(UserService.class);
        validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new UserController(userService, mock(RateLimiter.class), mock(CurrentUserService.class)))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setValidator(validator)
                .build();
    }

    @AfterEach
    void tearDown() {
        validator.close();
    }

    @Test
    void updateProfileReturnsUserResponseAndNeverAHash() throws Exception {
        when(userService.updateProfile(eq(7L), any(UpdateUserRequest.class)))
                .thenReturn(new UserResponse(7L, "Alex", "Smith", "alex", "alex@example.com"));

        mockMvc.perform(put("/api/users/7")
                        .contentType("application/json")
                        .content("""
                                {"firstName":"Alex","lastName":"Smith","email":"alex@example.com",
                                 "username":"ignored","hashedPassword":"ignored"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.username").value("alex"))
                .andExpect(jsonPath("$.hashedPassword").doesNotExist());
        verify(userService).updateProfile(7L, new UpdateUserRequest("Alex", "Smith", "alex@example.com"));
    }

    @Test
    void updateProfileValidationReturnsBadRequest() throws Exception {
        mockMvc.perform(put("/api/users/7")
                        .contentType("application/json")
                        .content("""
                                {"firstName":"","lastName":"Smith","email":"invalid"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.firstName").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists());
    }

    @Test
    void passwordValidationReturnsBadRequest() throws Exception {
        mockMvc.perform(put("/api/users/me/password")
                        .contentType("application/json")
                        .content("""
                                {"currentPassword":"old-password","newPassword":"short"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").exists());
    }

    @Test
    void passwordChangeReturnsOnlyTheNewToken() throws Exception {
        ChangePasswordRequest request = new ChangePasswordRequest("old-password", "new-password");
        when(userService.changePassword(request)).thenReturn("new-token");

        mockMvc.perform(put("/api/users/me/password")
                        .contentType("application/json")
                        .content("""
                                {"currentPassword":"old-password","newPassword":"new-password"}
                                """))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"token\":\"new-token\"}", JsonCompareMode.STRICT));
        verify(userService).changePassword(request);
    }
}
