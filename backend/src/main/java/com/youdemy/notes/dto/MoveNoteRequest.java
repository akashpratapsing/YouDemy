package com.youdemy.notes.dto;

import java.util.UUID;

/** A null collectionId removes the note from its collection without deleting it. */
public record MoveNoteRequest(UUID collectionId) {
}
