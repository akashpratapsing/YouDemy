package com.youdemy.notes.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record ReorderNotesRequest(
        @NotEmpty(message = "items is required.")
        List<@Valid ReorderNoteRequest> items
) {
}
