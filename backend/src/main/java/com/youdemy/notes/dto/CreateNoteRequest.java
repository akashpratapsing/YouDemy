package com.youdemy.notes.dto;

import com.youdemy.notes.entity.NoteSourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateNoteRequest(
        @Size(max = 255, message = "Title is too long.")
        String title,

        String content,

        @NotNull(message = "Source type is required.")
        NoteSourceType sourceType,

        UUID videoId,

        UUID playlistId,

        UUID collectionId
) {
}
