package com.pian.selectionassistant.action.prompt;

import com.pian.selectionassistant.action.ActionType;
import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import org.springframework.stereotype.Component;

@Component
public class ActionPromptFactory {

    public String buildPrompt(SelectionActionRequest request) {
        if (request.actionType() != ActionType.CUSTOM && hasText(request.promptTemplate())) {
            return buildPromptFromTemplate(request.selectedText(), request.targetLanguage(), request.promptTemplate());
        }

        return switch (request.actionType()) {
            case TRANSLATE -> buildTranslatePrompt(request.selectedText(), request.targetLanguage());
            case EXPLAIN -> buildExplainPrompt(request.selectedText());
            case SUMMARY -> buildSummaryPrompt(request.selectedText());
            case CUSTOM -> buildCustomPrompt(request.selectedText(), request.customPrompt());
        };
    }

    private String buildPromptFromTemplate(String selectedText, String targetLanguage, String promptTemplate) {
        String language = hasText(targetLanguage) ? targetLanguage : "zh-CN";
        String preparedTemplate = promptTemplate.replace("{{language}}", language);
        if (preparedTemplate.contains("{{text}}")) {
            return preparedTemplate.replace("{{text}}", selectedText);
        }
        return preparedTemplate.trim() + "\n\n" + selectedText;
    }

    private String buildTranslatePrompt(String selectedText, String targetLanguage) {
        String language = hasText(targetLanguage) ? targetLanguage : "zh-CN";
        return """
                请将下面的文本翻译为 %s，保持原意准确、表达自然。

                原文：
                %s
                """.formatted(language, selectedText);
    }

    private String buildExplainPrompt(String selectedText) {
        return """
                请解释下面文本的含义、上下文和关键概念，输出简洁清晰。

                原文：
                %s
                """.formatted(selectedText);
    }

    private String buildSummaryPrompt(String selectedText) {
        return """
                请总结下面文本的核心内容，提炼重点，输出简洁摘要。

                原文：
                %s
                """.formatted(selectedText);
    }

    private String buildCustomPrompt(String selectedText, String customPrompt) {
        if (!hasText(customPrompt)) {
            throw new IllegalArgumentException("自定义动作必须提供 customPrompt");
        }
        return """
                用户选中文本：
                %s

                执行指令：
                %s
                """.formatted(selectedText, customPrompt);
    }

    private boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
