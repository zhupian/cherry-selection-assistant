package com.pian.selectionassistant.action.prompt;

import com.pian.selectionassistant.action.ActionType;
import com.pian.selectionassistant.action.dto.SelectionActionRequest;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ActionPromptFactoryTest {

    private final ActionPromptFactory factory = new ActionPromptFactory();

    @Test
    void shouldBuildTranslatePrompt() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "Hello world",
                "zh-CN",
                null,
                null
        );

        String prompt = factory.buildPrompt(request);

        assertThat(prompt).contains("翻译");
        assertThat(prompt).contains("zh-CN");
        assertThat(prompt).contains("Hello world");
    }

    @Test
    void shouldBuildExplainPrompt() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.EXPLAIN,
                "closure",
                null,
                null,
                null
        );

        String prompt = factory.buildPrompt(request);

        assertThat(prompt).contains("解释");
        assertThat(prompt).contains("closure");
    }

    @Test
    void shouldBuildSummaryPrompt() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.SUMMARY,
                "This is a long article.",
                null,
                null,
                null
        );

        String prompt = factory.buildPrompt(request);

        assertThat(prompt).contains("总结");
        assertThat(prompt).contains("This is a long article.");
    }

    @Test
    void shouldBuildCustomPrompt() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.CUSTOM,
                "Atomic Habits",
                null,
                "请提取这段文本的关键行动项",
                null
        );

        String prompt = factory.buildPrompt(request);

        assertThat(prompt).contains("Atomic Habits");
        assertThat(prompt).contains("请提取这段文本的关键行动项");
    }

    @Test
    void shouldBuildPromptFromPromptTemplateOverride() {
        SelectionActionRequest request = new SelectionActionRequest(
                ActionType.TRANSLATE,
                "Hello world",
                "zh-CN",
                null,
                "请把下面内容转换成 {{language}}，只返回结果：\n\n{{text}}"
        );

        String prompt = factory.buildPrompt(request);

        assertThat(prompt).contains("转换成 zh-CN");
        assertThat(prompt).contains("Hello world");
        assertThat(prompt).doesNotContain("保持原意准确");
    }
}
