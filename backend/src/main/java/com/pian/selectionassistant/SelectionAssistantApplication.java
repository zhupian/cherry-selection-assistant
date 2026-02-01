package com.pian.selectionassistant;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class SelectionAssistantApplication {

    public static void main(String[] args) {
        SpringApplication.run(SelectionAssistantApplication.class, args);
    }

}
