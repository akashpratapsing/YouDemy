package com.youdemy.notes.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateNoteCollectionRequest(
        @NotBlank(message = "Collection name is required.")
        @Size(max = 255, message = "Collection name is too long.")
        String name,
        UUID parentId
) {
}
