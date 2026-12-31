package com.careercrack.careercrack.problem;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.problem.dto.TagResponse;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TagServiceTest {

    @Mock
    private TagRepository tagRepository;

    @Mock
    private TagMapper tagMapper;

    @Mock
    private CurrentUserService currentUserService;

    private TagService service;

    @BeforeEach
    void setUp() {
        service = new TagService(tagRepository, tagMapper, currentUserService);
    }

    private static Tag tag(String name) {
        Tag tag = new Tag();
        tag.setName(name);
        return tag;
    }

    // ---- findOrCreate ----

    @Test
    void findOrCreateReturnsAnExistingTagWithoutInsertingAnything() {
        Tag existing = tag("Hash Table");
        when(tagRepository.findByNameIgnoreCase("hash table")).thenReturn(Optional.of(existing));

        assertThat(service.findOrCreate("Hash Table")).isSameAs(existing);

        verify(tagRepository, never()).insertIfAbsent(any(String.class));
    }

    @Test
    void caseAndExtraSpacesDoNotMatter() {
        Tag existing = tag("Dynamic Programming");
        when(tagRepository.findByNameIgnoreCase("dynamic programming")).thenReturn(Optional.of(existing));

        assertThat(service.findOrCreate("  Dynamic   PROGRAMMING ")).isSameAs(existing);
    }

    @Test
    void aMissingTagIsInsertedInLowerCaseAndThenFound() {
        Tag created = tag("graph");
        when(tagRepository.findByNameIgnoreCase("graph")).thenReturn(Optional.empty(), Optional.of(created));

        assertThat(service.findOrCreate("Graph")).isSameAs(created);

        verify(tagRepository).insertIfAbsent("graph");
    }

    @Test
    void aTagSavedByAnotherRequestAMomentEarlierIsStillFound() {
        // the insert does nothing (0 rows) because the other request won; the lookup after it finds that request's tag
        Tag theirs = tag("graph");
        when(tagRepository.findByNameIgnoreCase("graph")).thenReturn(Optional.empty(), Optional.of(theirs));
        when(tagRepository.insertIfAbsent("graph")).thenReturn(0);

        assertThat(service.findOrCreate("graph")).isSameAs(theirs);
    }

    @Test
    void ifTheTagCannotBeFoundEvenAfterTheInsertTheFailureIsClear() {
        when(tagRepository.findByNameIgnoreCase("graph")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findOrCreate("graph"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("graph");
    }

    @Test
    void aBlankOrTooLongNameIsRefused() {
        assertThatThrownBy(() -> service.findOrCreate("   ")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.findOrCreate(null)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.findOrCreate("x".repeat(51))).isInstanceOf(BadRequestException.class);
        verify(tagRepository, never()).insertIfAbsent(any(String.class));
    }

    @Test
    void aNameOfExactlyFiftyCharactersIsAccepted() {
        String fifty = "x".repeat(50);
        Tag existing = tag(fifty);
        when(tagRepository.findByNameIgnoreCase(fifty)).thenReturn(Optional.of(existing));

        assertThat(service.findOrCreate(fifty)).isSameAs(existing);
    }

    // ---- resolve ----

    @Test
    void resolveKeepsTheOrderAndDropsBlanksAndRepeatsInAnyCase() {
        Tag graph = tag("graph");
        Tag dp = tag("dp");
        when(tagRepository.findByNameIgnoreCase("graph")).thenReturn(Optional.of(graph));
        when(tagRepository.findByNameIgnoreCase("dp")).thenReturn(Optional.of(dp));

        List<Tag> tags = service.resolve(Arrays.asList("Graph", "graph ", "", "   ", null, "DP"));

        assertThat(tags).containsExactly(graph, dp);
        verify(tagRepository).findByNameIgnoreCase("graph");
        verify(tagRepository).findByNameIgnoreCase("dp");
    }

    @Test
    void resolveOfNothingIsAnEmptyList() {
        assertThat(service.resolve(null)).isEmpty();
        assertThat(service.resolve(List.of())).isEmpty();
        assertThat(service.resolve(List.of("  ", ""))).isEmpty();
    }

    @Test
    void resolveRefusesMoreThanTwentyDifferentTags() {
        List<String> twenty = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            twenty.add("tag" + i);
            when(tagRepository.findByNameIgnoreCase("tag" + i)).thenReturn(Optional.of(tag("tag" + i)));
        }
        assertThat(service.resolve(twenty)).hasSize(20);

        List<String> twentyOne = new ArrayList<>(twenty);
        twentyOne.add("tag20");
        assertThatThrownBy(() -> service.resolve(twentyOne))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("20");
    }

    @Test
    void repeatsDoNotCountTowardsTheLimit() {
        List<String> names = new ArrayList<>();
        for (int i = 0; i < 30; i++) {
            names.add("same");
        }
        when(tagRepository.findByNameIgnoreCase("same")).thenReturn(Optional.of(tag("same")));

        assertThat(service.resolve(names)).hasSize(1);
    }

    // ---- normalize ----

    @Test
    void normalizeTrimsCollapsesSpacesAndLowersTheCase() {
        assertThat(TagService.normalize("  Two   Pointers ")).isEqualTo("two pointers");
        assertThat(TagService.normalize("I/O")).isEqualTo("i/o");
        assertThat(TagService.normalize("\tTree\n")).isEqualTo("tree");
    }

    @Test
    void normalizeGivesNullForNothing() {
        assertThat(TagService.normalize(null)).isNull();
        assertThat(TagService.normalize("")).isNull();
        assertThat(TagService.normalize(" \t ")).isNull();
    }

    @Test
    void lowerCasingDoesNotDependOnTheComputersLanguage() {
        // with a Turkish default locale "TITLE".toLowerCase() would give "tıtle"
        assertThat(TagService.normalize("TITLE")).isEqualTo("title");
    }

    // ---- list ----

    @Test
    void theListHoldsTheTagsTheSignedInUserMaySee() {
        List<Tag> tags = List.of(tag("a"), tag("b"));
        // a mock, because this test does not care what a TagResponse holds
        TagResponse first = mock(TagResponse.class);
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(tagRepository.findVisibleTo(7L)).thenReturn(tags);
        when(tagMapper.toDto(tags)).thenReturn(List.of(first));

        assertThat(service.getVisibleTags()).containsExactly(first);
    }
}
