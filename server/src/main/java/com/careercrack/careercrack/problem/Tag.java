package com.careercrack.careercrack.problem;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "tags", schema = "careercrack")
public class Tag {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", unique = true, updatable = false)
    private Long id;

    @Column(name = "name")
    @NotNull
    @Size(max = 50)
    private String name;

    // one of the standard tags, which everybody sees. Only a migration sets it
    @Column(name = "is_default", insertable = false, updatable = false)
    private boolean isDefault;

    // whose tag it is; the standard ones are nobody's. Only an insert sets it (TagRepository.insertIfAbsent)
    @Column(name = "user_id", insertable = false, updatable = false)
    private Long userId;
}
