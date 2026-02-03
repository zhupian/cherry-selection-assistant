package com.pian.selectionassistant.action;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

import java.util.Arrays;

public enum ActionType {
    TRANSLATE("translate"),
    EXPLAIN("explain"),
    SUMMARY("summary"),
    CUSTOM("custom");

    private final String wireValue;

    ActionType(String wireValue) {
        this.wireValue = wireValue;
    }

    @JsonValue
    public String getWireValue() {
        return wireValue;
    }

    @JsonCreator
    public static ActionType fromWireValue(String value) {
        return Arrays.stream(values())
                .filter(actionType -> actionType.wireValue.equalsIgnoreCase(value))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("不支持的 actionType: " + value));
    }
}
