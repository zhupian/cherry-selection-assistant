package com.pian.selectionassistant.action.dto;

import com.pian.selectionassistant.action.ActionType;

public record SelectionActionResponse(
        ActionType actionType,
        String content
) {
}
