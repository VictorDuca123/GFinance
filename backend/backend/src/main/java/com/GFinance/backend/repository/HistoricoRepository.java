package com.GFinance.backend.repository;

import com.GFinance.backend.model.Historico;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HistoricoRepository extends JpaRepository<Historico, Long> {

    @EntityGraph(attributePaths = "responsavel")
    List<Historico> findAllByOrderByDataHoraDescIdDesc();
}