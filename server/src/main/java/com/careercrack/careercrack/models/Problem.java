package com.careercrack.careercrack.models;

import com.careercrack.careercrack.enums.Status;
import com.careercrack.careercrack.user.User;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "problems", schema = "careercrack")
public class Problem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", unique = true, updatable = false)
    private Long id;

    // A User can have many Problems
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    @NotNull
    private User user;

    // A Category can have many Problems
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    @NotNull
    private ProblemCategory problemCategory;

    @Column(name = "title")
    @NotNull
    @Size(min = 5, max = 255)
    private String title;

    @Column(name = "external_link")
    private String externalLink;

    @Column(name = "difficulty")
    @Size(max = 10)
    private String difficulty;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 20)
    private Status status;

    @Column(name = "description")
    private String description;

    @Column(name = "solution")
    private String solution;

    // The explicit type stops ddl-auto=update from creating a 255-character column.
    @Column(name = "code", columnDefinition = "TEXT")
    private String code;

    @Column(name = "code_language", length = 20)
    private String codeLanguage;

    @Column(name = "created_at")
    @CreationTimestamp
    private Instant createdAt;

    @Column(name = "updated_at")
    @UpdateTimestamp
    private Instant updatedAt;

    // Many Problems can have many Tags.
    // Starts as an empty list (it used to start as null, so getTags().add(...) on a new Problem was a
    // NullPointerException).
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "problem_tags",
            schema = "careercrack",
            joinColumns = @JoinColumn(name = "problem_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id"))
    private List<Tag> tags = new ArrayList<>();

    // One problem can have many resources
    @OneToMany(fetch = FetchType.LAZY, mappedBy = "problem")
    private List<ProblemResource> problemResources = new ArrayList<>();
}
