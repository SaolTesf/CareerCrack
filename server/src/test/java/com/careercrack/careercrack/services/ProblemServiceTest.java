package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.dtos.CreateProblemRequest;
import com.careercrack.careercrack.dtos.ProblemResponse;
import com.careercrack.careercrack.dtos.UpdateProblemRequest;
import com.careercrack.careercrack.mappers.ProblemMapper;
import com.careercrack.careercrack.models.Problem;
import com.careercrack.careercrack.models.ProblemCategory;
import com.careercrack.careercrack.repositories.ProblemCategoryRepository;
import com.careercrack.careercrack.repositories.ProblemRepository;
import com.careercrack.careercrack.user.User;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mapstruct.factory.Mappers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProblemServiceTest {

    @Mock
    private ProblemRepository problemRepository;

    @Mock
    private ProblemCategoryRepository problemCategoryRepository;

    @Mock
    private CurrentUserService currentUserService;

    @Mock
    private TagService tagService;

    private ProblemService service;

    @BeforeEach
    void setUp() {
        User user = new User();
        user.setId(7L);
        when(currentUserService.getCurrentUser()).thenReturn(user);
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(problemCategoryRepository.findById(1L)).thenReturn(Optional.of(new ProblemCategory()));
        when(problemRepository.save(any(Problem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        service = new ProblemService(
                problemRepository,
                problemCategoryRepository,
                Mappers.getMapper(ProblemMapper.class),
                currentUserService,
                tagService);
    }

    private static CreateProblemRequest createRequest(String code, String language) {
        CreateProblemRequest request = new CreateProblemRequest();
        request.setCategoryId(1L);
        request.setTitle("Two Sum");
        request.setCode(code);
        request.setCodeLanguage(language);
        return request;
    }

    private void existingProblem(String code, String language) {
        Problem problem = new Problem();
        problem.setId(5L);
        problem.setTitle("Two Sum");
        problem.setCode(code);
        problem.setCodeLanguage(language);
        when(problemRepository.findByIdAndUser_Id(5L, 7L)).thenReturn(Optional.of(problem));
    }

    // ---- create ----

    @Test
    void createKeepsCodeExactlyAsTyped() {
        String code = "    def f(self):\n        return 1\n";

        ProblemResponse response = service.createProblem(createRequest(code, "python"));

        assertThat(response.getCode()).isEqualTo(code);
        assertThat(response.getCodeLanguage()).isEqualTo("python");
    }

    @Test
    void createStoresBlankCodeAsNull() {
        ProblemResponse response = service.createProblem(createRequest("  \n", "python"));

        assertThat(response.getCode()).isNull();
        assertThat(response.getCodeLanguage()).isNull();
    }

    @Test
    void createRejectsCodeWithoutALanguage() {
        assertThatThrownBy(() -> service.createProblem(createRequest("x = 1", null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Choose a language for the code");
    }

    // ---- update ----

    @Test
    void updateWithoutCodeFieldsKeepsThem() {
        existingProblem("  x = 1\n", "python");
        UpdateProblemRequest request = new UpdateProblemRequest();
        request.setTitle("Three Sum");

        ProblemResponse response = service.updateProblem(5L, request);

        assertThat(response.getTitle()).isEqualTo("Three Sum");
        assertThat(response.getCode()).isEqualTo("  x = 1\n");
        assertThat(response.getCodeLanguage()).isEqualTo("python");
    }

    @Test
    void updateWithEmptyCodeClearsBoth() {
        existingProblem("x = 1", "python");
        UpdateProblemRequest request = new UpdateProblemRequest();
        request.setCode("");

        ProblemResponse response = service.updateProblem(5L, request);

        assertThat(response.getCode()).isNull();
        assertThat(response.getCodeLanguage()).isNull();
    }

    @Test
    void updateCanChangeOnlyTheLanguage() {
        existingProblem("const a = 1;", "javascript");
        UpdateProblemRequest request = new UpdateProblemRequest();
        request.setCodeLanguage("typescript");

        ProblemResponse response = service.updateProblem(5L, request);

        assertThat(response.getCode()).isEqualTo("const a = 1;");
        assertThat(response.getCodeLanguage()).isEqualTo("typescript");
    }
}
