-- Clientes (sem o admin)
SELECT id, name, email
FROM users
WHERE role = 'cliente'
ORDER BY name;

-- Reservas com o nome do cliente e da caixa
SELECT r.id, u.name AS cliente, b.name AS caixa, r.code, r.status, r.starts_at, r.ends_at
FROM reservations r
JOIN users u ON u.id = r.user_id
JOIN boxes b ON b.id = r.box_id
ORDER BY r.starts_at;

-- Quantas reservas tem cada cliente(inclui quem tem 0)
SELECT u.name AS cliente, COUNT(r.id) AS reservas
FROM users u
LEFT JOIN reservations r ON r.user_id = u.id
WHERE u.role = 'cliente'
GROUP BY u.id, u.name
ORDER BY u.name;

-- Encomendas por levantar
SELECT r.id, u.name AS cliente, r.code, r.ends_at
FROM reservations r
JOIN users u ON u.id = r.user_id
WHERE r.status = 'entregue';

-- Eventos com o cliente(vazio = evento sem reserva)
SELECT e.created_at, e.type, e.message, u.name AS cliente
FROM events e
LEFT JOIN reservations r ON r.id = e.reservation_id
LEFT JOIN users u ON u.id = r.user_id
ORDER BY e.created_at DESC;
