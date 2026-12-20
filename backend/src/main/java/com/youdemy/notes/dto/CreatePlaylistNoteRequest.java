package com.youdemy.notes.dto;

import jakarta.validation.constraints.Size;

public record CreatePlaylistNoteRequest(
        @Size(max = 255, message = "Title is too long.")
        String title,

        String content
) {
}
