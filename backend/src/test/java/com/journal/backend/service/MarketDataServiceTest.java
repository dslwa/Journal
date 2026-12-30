package com.journal.backend.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class MarketDataServiceTest {

    @Test
    void futuresAreNotLookedUpAsStocks() {
        RestTemplate restTemplate = mock(RestTemplate.class);

        assertThat(new MarketDataService(restTemplate).getCurrentPrice("es")).isNull();
        verifyNoInteractions(restTemplate);
    }
}
