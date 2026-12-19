package com.youdemy.notes.dto;

import jakarta.validation.constraints.Size;

/** Backward-compatible video-note save payload (also used by new editor). */
public record SaveNoteRequest(
        @Size(max = 255, message = "Title is too long.")
        String title,

        /** HTML (legacy) or structured JSON string. */
        @Size(max = 500_000, message = "The note is too large.")
        String content,

        /** Version of the note the client edited. Null means create/overwrite legacy flow. */
        Long version
) {
}
