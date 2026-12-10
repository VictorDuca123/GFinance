-- Só cria índices: nenhum dado é alterado e nada é apagado.
-- 1) Índices nas chaves estrangeiras para responsavel: o PostgreSQL não os cria sozinho. Sem eles, conferir
--    "este responsável ainda tem registros?" (ON DELETE RESTRICT) lê as tabelas inteiras.
CREATE INDEX IF NOT EXISTS idx_cliente_responsavel     ON cliente (id_responsavel);
CREATE INDEX IF NOT EXISTS idx_fornecedor_responsavel  ON fornecedor (id_responsavel);
CREATE INDEX IF NOT EXISTS idx_recebimento_responsavel ON recebimento (id_responsavel);
CREATE INDEX IF NOT EXISTS idx_saida_responsavel       ON saida (id_responsavel);
CREATE INDEX IF NOT EXISTS idx_historico_responsavel   ON historico (id_responsavel);

-- 2) Mesma ordem das listas (mais recente primeiro, com o id como desempate): o banco entrega cada página
--    do histórico e as listas de entradas e saídas já ordenadas, sem ordenar tudo a cada consulta.
CREATE INDEX IF NOT EXISTS idx_historico_data_hora_id   ON historico (data_hora DESC, id_historico DESC);
CREATE INDEX IF NOT EXISTS idx_recebimento_data_id      ON recebimento (data_recebimento DESC, id_recebimento DESC);
CREATE INDEX IF NOT EXISTS idx_saida_data_id            ON saida (data_saida DESC, id_saida DESC);
