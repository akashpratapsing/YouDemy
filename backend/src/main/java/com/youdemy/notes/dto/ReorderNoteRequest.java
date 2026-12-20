package com.youdemy.notes.dto;

public record ReorderNoteRequest(
        java.util.UUID noteId,
        int position
) {
}
