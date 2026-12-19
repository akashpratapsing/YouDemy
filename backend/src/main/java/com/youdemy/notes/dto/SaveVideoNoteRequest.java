package com.youdemy.notes.dto;

public record SaveVideoNoteRequest(
        String title,
        String content,
        Long version
) {
}
