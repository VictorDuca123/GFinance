package com.GFinance.backend.repository;

import com.GFinance.backend.model.Recebimento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RecebimentoRepository extends JpaRepository<Recebimento, Long> {

    List<Recebimento> findAllByOrderByDataRecebimentoDescIdDesc();

    List<Recebimento> findByClienteIdOrderByDataRecebimentoDescIdDesc(Long clienteId);
}