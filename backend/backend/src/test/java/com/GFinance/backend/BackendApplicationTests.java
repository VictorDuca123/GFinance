package com.GFinance.backend;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class BackendApplicationTests extends TesteDeIntegracao {

	@Test
	void contextLoadsNoBancoDeTeste() {
		assertThat(jdbc.queryForObject("SELECT current_database()", String.class)).isEqualTo(BANCO_DE_TESTE);
	}

}
