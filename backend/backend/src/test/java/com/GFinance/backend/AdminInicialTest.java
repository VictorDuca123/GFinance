package com.GFinance.backend;

import com.GFinance.backend.model.Usuario;
import com.GFinance.backend.repository.SessaoDeAparelhoRepository;
import com.GFinance.backend.repository.UsuarioRepository;
import com.GFinance.backend.service.AdminInicialService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminInicialTest {

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final UsuarioRepository repository = mock(UsuarioRepository.class);
    private final SessaoDeAparelhoRepository sessoes = mock(SessaoDeAparelhoRepository.class);

    @Test
    void criaAdminSemEspacosNasPontas() {
        when(repository.count()).thenReturn(0L);
        when(repository.findByUsername("victor")).thenReturn(Optional.empty());

        new AdminInicialService(repository, sessoes, encoder, " victor\n", "senha-muito-forte\r\n", false).run(null);

        ArgumentCaptor<Usuario> salvo = ArgumentCaptor.forClass(Usuario.class);
        verify(repository).save(salvo.capture());
        assertThat(salvo.getValue().getUsername()).isEqualTo("victor");
        assertThat(encoder.matches("senha-muito-forte", salvo.getValue().getSenhaHash())).isTrue();
    }

    @Test
    void naoMexeNoAdminExistenteSemRedefinir() {
        when(repository.count()).thenReturn(1L);

        new AdminInicialService(repository, sessoes, encoder, "victor", "senha-muito-forte", false).run(null);

        verify(repository, never()).save(any());
    }

    @Test
    void redefineSenhaEDesbloqueiaAdminExistente() {
        Usuario existente = new Usuario("victor", encoder.encode("senha-antiga-1234"), LocalDateTime.now());
        for (int i = 0; i < 5; i++) {
            existente.registrarErro(LocalDateTime.now(), 5, 15);
        }
        when(repository.count()).thenReturn(1L);
        when(repository.findByUsername("victor")).thenReturn(Optional.of(existente));

        new AdminInicialService(repository, sessoes, encoder, "victor", "senha-nova-12345", true).run(null);

        verify(repository).save(existente);
        assertThat(encoder.matches("senha-nova-12345", existente.getSenhaHash())).isTrue();
        assertThat(existente.estaBloqueado(LocalDateTime.now())).isFalse();
    }
}
