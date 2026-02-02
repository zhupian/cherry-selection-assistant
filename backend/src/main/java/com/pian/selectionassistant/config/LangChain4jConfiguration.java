package com.pian.selectionassistant.config;

import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.StreamingChatModel;
import dev.langchain4j.model.openai.OpenAiChatModel;
import dev.langchain4j.model.openai.OpenAiStreamingChatModel;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class LangChain4jConfiguration {

    @Bean
    public ChatModel chatModel(AiProperties aiProperties) {
        return OpenAiChatModel.builder()
                .baseUrl(aiProperties.getBaseUrl())
                .apiKey(aiProperties.getApiKey())
                .modelName(aiProperties.getModelName())
                .temperature(aiProperties.getTemperature())
                .logRequests(aiProperties.isLogRequests())
                .logResponses(aiProperties.isLogResponses())
                .build();
    }

    @Bean
    public StreamingChatModel streamingChatModel(AiProperties aiProperties) {
        return OpenAiStreamingChatModel.builder()
                .baseUrl(aiProperties.getBaseUrl())
                .apiKey(aiProperties.getApiKey())
                .modelName(aiProperties.getModelName())
                .temperature(aiProperties.getTemperature())
                .logRequests(aiProperties.isLogRequests())
                .logResponses(aiProperties.isLogResponses())
                .accumulateToolCallId(false)
                .build();
    }
}
