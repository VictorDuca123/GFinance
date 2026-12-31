-- Corrige a grafia do responsável: Leo -> Léo.
-- Só muda o nome; o id continua o mesmo, então os lançamentos e pedidos dele são mantidos.
UPDATE responsavel
SET nome = 'Léo'
WHERE nome = 'Leo'
  AND NOT EXISTS (SELECT 1 FROM responsavel WHERE nome = 'Léo');
