-- Refresh only the three known development fixtures so date filtering stays useful.
UPDATE games SET "coverUrl" = CASE "titleEn"
  WHEN 'Root' THEN '/demo-games.jpg#root'
  WHEN 'Azul' THEN '/demo-games.jpg#azul'
  WHEN 'Catan' THEN '/demo-games.jpg#catan'
END WHERE id IN ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000013');

WITH demo_day AS (
  SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Tehran')
    + CASE WHEN (now() AT TIME ZONE 'Asia/Tehran')::time >= time '18:30' THEN interval '1 day' ELSE interval '0 days' END AS day
)
INSERT INTO gatherings(id,"hostId",city,area,"startsAt",capacity,"externalGuests",plan,booking,teaching,"costKind","costToman")
SELECT id::uuid,'00000000-0000-4000-8000-000000000001','تهران',area,
  (demo_day.day + hours * interval '1 hour') AT TIME ZONE 'Asia/Tehran',
  4, guests, 'SCHEDULED', 'UNRESERVED', true, cost::"CostKind", amount
FROM demo_day CROSS JOIN (VALUES
 ('00000000-0000-4000-8000-000000000032','ونک',19,1,'FREE',NULL::integer),
 ('00000000-0000-4000-8000-000000000033','پونک',20,0,'FIXED',75000),
 ('00000000-0000-4000-8000-000000000034','صادقیه',21,2,'ORDER_REQUIRED',NULL::integer)
) AS examples(id,area,hours,guests,cost,amount)
ON CONFLICT (id) DO UPDATE SET "startsAt"=EXCLUDED."startsAt",
  "endsAt"=CASE WHEN gatherings."endsAt" IS NOT NULL AND gatherings."startsAt" IS NOT NULL
    THEN EXCLUDED."startsAt" + (gatherings."endsAt" - gatherings."startsAt") ELSE NULL END;

-- Retain the original undated Root gathering for testing flexible plans.
INSERT INTO gathering_games("gatheringId","gameId") VALUES
 ('00000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000011'),
 ('00000000-0000-4000-8000-000000000033','00000000-0000-4000-8000-000000000012'),
 ('00000000-0000-4000-8000-000000000034','00000000-0000-4000-8000-000000000013')
ON CONFLICT DO NOTHING;
INSERT INTO participations("gatheringId","userId",status) VALUES
 ('00000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000001','CONFIRMED'),
 ('00000000-0000-4000-8000-000000000033','00000000-0000-4000-8000-000000000001','CONFIRMED'),
 ('00000000-0000-4000-8000-000000000034','00000000-0000-4000-8000-000000000001','CONFIRMED')
ON CONFLICT DO NOTHING;
