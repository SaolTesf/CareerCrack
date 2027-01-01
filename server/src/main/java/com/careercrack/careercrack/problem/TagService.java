package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.problem.dto.TagResponse;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TagService {

    // the length of tags.name in the database
    static final int MAX_NAME_LENGTH = 50;
    static final int MAX_TAGS_PER_PROBLEM = 20;

    private final TagRepository tagRepository;
    private final TagMapper tagMapper;
    private final CurrentUserService currentUserService;

    public TagService(TagRepository tagRepository, TagMapper tagMapper, CurrentUserService currentUserService) {
        this.tagRepository = tagRepository;
        this.tagMapper = tagMapper;
        this.currentUserService = currentUserService;
    }

    /** The standard tags, and those the user has on a problem of their own. */
    @Transactional(readOnly = true)
    public List<TagResponse> getVisibleTags() {
        return tagMapper.toDto(tagRepository.findVisibleTo(currentUserService.getCurrentUserId()));
    }

    /**
     * The tag with this name: a standard one, or the signed-in user's own, created if they do not have it yet. Case and
     * extra spaces do not matter: " Dynamic   PROGRAMMING " finds (or creates) "dynamic programming". New tags are saved
     * in lower case.
     */
    @Transactional
    public Tag findOrCreate(String name) {
        String normalized = normalize(name);
        if (normalized == null) {
            throw new BadRequestException("Tag name cannot be blank");
        }
        Long userId = currentUserService.getCurrentUserId();
        // Look first: the standard tags have capitals, such as "Hash Table", and a user needs no "hash table" of their
        // own next to one.
        return tagRepository.findUsable(normalized, userId).stream().findFirst().orElseGet(() -> {
            // Does nothing if another request saved the same tag a moment ago (see TagRepository.insertIfAbsent),
            // so the lookup after it finds the tag either way.
            tagRepository.insertIfAbsent(normalized, userId);
            return tagRepository.findUsable(normalized, userId).stream()
                    .findFirst()
                    .orElseThrow(() ->
                            new IllegalStateException("Tag '" + normalized + "' was not found after it was saved"));
        });
    }

    /**
     * The tags for a list of names, in the same order, creating the ones that do not exist. Blank names and repeats
     * (in any case) are dropped. More than 20 different names is a 400.
     */
    @Transactional
    public List<Tag> resolve(List<String> names) {
        List<Tag> tags = new ArrayList<>();
        for (String name : normalizeAll(names)) {
            tags.add(findOrCreate(name));
        }
        return tags;
    }

    // trimmed, inner spaces collapsed, lower case; null for a name with nothing in it
    static String normalize(String name) {
        if (name == null) {
            return null;
        }
        String cleaned = name.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        if (cleaned.isEmpty()) {
            return null;
        }
        if (cleaned.length() > MAX_NAME_LENGTH) {
            throw new BadRequestException("Tag names can be at most " + MAX_NAME_LENGTH + " characters");
        }
        return cleaned;
    }

    static List<String> normalizeAll(List<String> names) {
        if (names == null) {
            return List.of();
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String name : names) {
            String cleaned = normalize(name);
            if (cleaned != null) {
                unique.add(cleaned);
            }
        }
        if (unique.size() > MAX_TAGS_PER_PROBLEM) {
            throw new BadRequestException("A problem can have at most " + MAX_TAGS_PER_PROBLEM + " tags");
        }
        return new ArrayList<>(unique);
    }
}
