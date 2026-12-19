package com.youdemy.notes.dto;

import jakarta.validation.constraints.Size;

public record UpdateNoteRequest(
        @Size(max = 255, message = "Title is too long.")
        String title,

        /** Structured editor JSON string/object serialized by the client. */
        String content,

        /** Version the client edited. Required for autosave conflict detection. */
        Long version
) {
}
