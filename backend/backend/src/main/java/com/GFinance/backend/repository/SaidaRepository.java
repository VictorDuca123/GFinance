package com.GFinance.backend.repository;

import com.GFinance.backend.model.Saida;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SaidaRepository extends JpaRepository<Saida, Long> {

    List<Saida> findAllByOrderByDataSaidaDescIdDesc();
}