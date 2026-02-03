package com.pian.selectionassistant.action.dto;

import com.pian.selectionassistant.action.ActionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SelectionActionRequest(
        @NotNull ActionType actionType,
        @NotBlank String selectedText,
        String targetLanguage,
        String customPrompt,
        String promptTemplate
) {
}
