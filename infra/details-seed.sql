-- Local fictional fixtures with explicit cost breakdowns.
UPDATE gatherings SET
  description = 'یه بازی استراتژیک دوستانه داریم، اگه تا حالا روت بازی نکردی هم می‌تونی بیای.',
  "joiningRule" = 'APPROVAL', experience = 'BEGINNER_FRIENDLY', "groupPreference" = 'ANY',
  "endsAt" = "startsAt" + interval '2 hours'
WHERE id = '00000000-0000-4000-8000-000000000032';
UPDATE gatherings SET
  description = 'کنار هم آزول بازی می‌کنیم. آموزش بازی هم داریم.',
  "joiningRule" = 'INSTANT', experience = 'BEGINNER_FRIENDLY',
  "endsAt" = "startsAt" + interval '1 hour 30 minutes'
WHERE id = '00000000-0000-4000-8000-000000000033';
UPDATE gatherings SET
  description = 'یه دست کاتان، مذاکره و ساختن جزیره!',
  "joiningRule" = 'APPROVAL', experience = 'EXPERIENCED',
  "endsAt" = "startsAt" + interval '2 hours'
WHERE id = '00000000-0000-4000-8000-000000000034';
INSERT INTO gathering_fees("gatheringId",source,kind,"amountToman",note) VALUES
  ('00000000-0000-4000-8000-000000000032','ORGANIZER','FREE',NULL,NULL),
  ('00000000-0000-4000-8000-000000000032','VENUE','FREE',NULL,NULL),
  ('00000000-0000-4000-8000-000000000033','ORGANIZER','FREE',NULL,NULL),
  ('00000000-0000-4000-8000-000000000033','VENUE','FIXED',75000,'برای هر نفر'),
  ('00000000-0000-4000-8000-000000000034','ORGANIZER','FREE',NULL,NULL),
  ('00000000-0000-4000-8000-000000000034','VENUE','ORDER_REQUIRED',NULL,'حداقل یک سفارش؛ مبلغ به انتخابت بستگی داره.')
ON CONFLICT DO NOTHING;

-- Closed and restricted examples for direct-link tests. Discovery excludes them.
INSERT INTO gatherings(id,"hostId",city,area,"startsAt","endsAt",capacity,"externalGuests",plan,booking,teaching,visibility,"joiningRule")
SELECT examples.id::uuid,g."hostId",g.city,g.area,g."startsAt",g."endsAt",examples.capacity,examples.guests,examples.plan::"Plan",'UNRESERVED',true,examples.visibility,'APPROVAL'
FROM gatherings g CROSS JOIN (VALUES
 ('00000000-0000-4000-8000-000000000035',2,1,'SCHEDULED','PUBLIC'),
 ('00000000-0000-4000-8000-000000000036',4,0,'CANCELLED','PUBLIC'),
 ('00000000-0000-4000-8000-000000000037',4,0,'SCHEDULED','LINK_ONLY')
) AS examples(id,capacity,guests,plan,visibility)
WHERE g.id='00000000-0000-4000-8000-000000000032'
ON CONFLICT (id) DO UPDATE SET "startsAt"=EXCLUDED."startsAt", "endsAt"=EXCLUDED."endsAt";
INSERT INTO gathering_games("gatheringId","gameId") VALUES
  ('00000000-0000-4000-8000-000000000035','00000000-0000-4000-8000-000000000011'),
  ('00000000-0000-4000-8000-000000000036','00000000-0000-4000-8000-000000000011'),
  ('00000000-0000-4000-8000-000000000037','00000000-0000-4000-8000-000000000011')
ON CONFLICT DO NOTHING;
INSERT INTO participations("gatheringId","userId",status) VALUES
  ('00000000-0000-4000-8000-000000000035','00000000-0000-4000-8000-000000000001','CONFIRMED'),
  ('00000000-0000-4000-8000-000000000036','00000000-0000-4000-8000-000000000001','CONFIRMED'),
  ('00000000-0000-4000-8000-000000000037','00000000-0000-4000-8000-000000000001','CONFIRMED')
ON CONFLICT DO NOTHING;
INSERT INTO gathering_fees("gatheringId",source,kind,"amountToman",note) VALUES
  ('00000000-0000-4000-8000-000000000035','ORGANIZER','FIXED',20000,'برای هر نفر'),
  ('00000000-0000-4000-8000-000000000035','VENUE','HOURLY',80000,'برای هر نفر')
ON CONFLICT DO NOTHING;
