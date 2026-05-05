-- Справочник оборудования для предприятия машиностроения: описания, серийные номера, местоположение, категория, следующее ТО

-- Обновляем существующие записи по названию
UPDATE public.equipment SET
  description = 'Универсальный токарный станок для механической обработки тел вращения. Используется в механическом цехе.',
  serial_number = 'MS-TOK-001',
  location = 'Механический цех',
  category = 'Металлорежущие станки',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '14 days')::date
WHERE name = 'Токарный станок';

UPDATE public.equipment SET
  description = 'Вертикально-фрезерный станок для обработки заготовок. Универсальное оборудование машиностроительного производства.',
  serial_number = 'MS-MIL-002',
  location = 'Механический цех',
  category = 'Металлорежущие станки',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '14 days')::date
WHERE name = 'Фрезерный станок';

UPDATE public.equipment SET
  description = 'Станок с числовым программным управлением для фрезерной и токарной обработки. Высокая точность и повторяемость.',
  serial_number = 'MS-CNC-003',
  location = 'Механический цех',
  category = 'Металлорежущие станки',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '14 days')::date
WHERE name = 'Станок ЧПУ';

UPDATE public.equipment SET
  description = 'Гидравлический пресс для штамповки и гибки металла. Кузнечно-прессовый участок.',
  serial_number = 'MS-GID-004',
  location = 'Кузнечно-прессовый цех',
  category = 'Кузнечно-прессовое оборудование',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '21 days')::date
WHERE name = 'Гидравлический пресс';

UPDATE public.equipment SET
  description = 'Полуавтоматическая сварка в среде защитного газа. Сварочный участок.',
  serial_number = 'MS-SVH-005',
  location = 'Сварочный участок',
  category = 'Сварочное оборудование',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '7 days')::date
WHERE name = 'Сварочный полуавтомат';

UPDATE public.equipment SET
  description = 'Мостовой кран для перемещения грузов в пролёте цеха. Подъёмно-транспортное оборудование.',
  serial_number = 'MS-KRN-006',
  location = 'Сборочный цех',
  category = 'Подъёмно-транспортное',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '30 days')::date
WHERE name = 'Мостовой кран';

UPDATE public.equipment SET
  description = 'КИМ для контроля точности деталей и оснастки. Участок контроля качества.',
  serial_number = 'MS-KIM-007',
  location = 'Отдел технического контроля',
  category = 'КИП и автоматика',
  next_maintenance_date = (CURRENT_DATE + INTERVAL '60 days')::date
WHERE name = 'Координатно-измерительная машина';

-- Добавляем недостающее оборудование (если такого названия ещё нет)
INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Токарный станок', 'Универсальный токарный станок для механической обработки тел вращения. Используется в механическом цехе.', 'MS-TOK-001', 'Механический цех', 'active', 'Металлорежущие станки', (CURRENT_DATE + INTERVAL '14 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Токарный станок');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Фрезерный станок', 'Вертикально-фрезерный станок для обработки заготовок. Универсальное оборудование машиностроительного производства.', 'MS-MIL-002', 'Механический цех', 'active', 'Металлорежущие станки', (CURRENT_DATE + INTERVAL '14 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Фрезерный станок');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Станок ЧПУ', 'Станок с числовым программным управлением для фрезерной и токарной обработки. Высокая точность и повторяемость.', 'MS-CNC-003', 'Механический цех', 'active', 'Металлорежущие станки', (CURRENT_DATE + INTERVAL '14 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Станок ЧПУ');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Гидравлический пресс', 'Гидравлический пресс для штамповки и гибки металла. Кузнечно-прессовый участок.', 'MS-GID-004', 'Кузнечно-прессовый цех', 'active', 'Кузнечно-прессовое оборудование', (CURRENT_DATE + INTERVAL '21 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Гидравлический пресс');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Сварочный полуавтомат', 'Полуавтоматическая сварка в среде защитного газа. Сварочный участок.', 'MS-SVH-005', 'Сварочный участок', 'active', 'Сварочное оборудование', (CURRENT_DATE + INTERVAL '7 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Сварочный полуавтомат');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Мостовой кран', 'Мостовой кран для перемещения грузов в пролёте цеха. Подъёмно-транспортное оборудование.', 'MS-KRN-006', 'Сборочный цех', 'active', 'Подъёмно-транспортное', (CURRENT_DATE + INTERVAL '30 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Мостовой кран');

INSERT INTO public.equipment (name, description, serial_number, location, status, category, next_maintenance_date)
SELECT 'Координатно-измерительная машина', 'КИМ для контроля точности деталей и оснастки. Участок контроля качества.', 'MS-KIM-007', 'Отдел технического контроля', 'active', 'КИП и автоматика', (CURRENT_DATE + INTERVAL '60 days')::date
WHERE NOT EXISTS (SELECT 1 FROM public.equipment WHERE name = 'Координатно-измерительная машина');

-- Дополнительное обновление пустых описаний для перечисленного оборудования
UPDATE public.equipment SET
  description = 'Универсальный токарный станок для механической обработки тел вращения. Используется в механическом цехе.',
  serial_number = COALESCE(serial_number, 'MS-TOK-001'),
  location = COALESCE(location, 'Механический цех'),
  category = COALESCE(category, 'Металлорежущие станки'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '14 days')::date)
WHERE name = 'Токарный станок' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'Вертикально-фрезерный станок для обработки заготовок. Универсальное оборудование машиностроительного производства.',
  serial_number = COALESCE(serial_number, 'MS-MIL-002'),
  location = COALESCE(location, 'Механический цех'),
  category = COALESCE(category, 'Металлорежущие станки'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '14 days')::date)
WHERE name = 'Фрезерный станок' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'Станок с числовым программным управлением для фрезерной и токарной обработки. Высокая точность и повторяемость.',
  serial_number = COALESCE(serial_number, 'MS-CNC-003'),
  location = COALESCE(location, 'Механический цех'),
  category = COALESCE(category, 'Металлорежущие станки'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '14 days')::date)
WHERE name = 'Станок ЧПУ' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'Гидравлический пресс для штамповки и гибки металла. Кузнечно-прессовый участок.',
  serial_number = COALESCE(serial_number, 'MS-GID-004'),
  location = COALESCE(location, 'Кузнечно-прессовый цех'),
  category = COALESCE(category, 'Кузнечно-прессовое оборудование'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '21 days')::date)
WHERE name = 'Гидравлический пресс' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'Полуавтоматическая сварка в среде защитного газа. Сварочный участок.',
  serial_number = COALESCE(serial_number, 'MS-SVH-005'),
  location = COALESCE(location, 'Сварочный участок'),
  category = COALESCE(category, 'Сварочное оборудование'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '7 days')::date)
WHERE name = 'Сварочный полуавтомат' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'Мостовой кран для перемещения грузов в пролёте цеха. Подъёмно-транспортное оборудование.',
  serial_number = COALESCE(serial_number, 'MS-KRN-006'),
  location = COALESCE(location, 'Сборочный цех'),
  category = COALESCE(category, 'Подъёмно-транспортное'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '30 days')::date)
WHERE name = 'Мостовой кран' AND (description IS NULL OR description = '');

UPDATE public.equipment SET
  description = 'КИМ для контроля точности деталей и оснастки. Участок контроля качества.',
  serial_number = COALESCE(serial_number, 'MS-KIM-007'),
  location = COALESCE(location, 'Отдел технического контроля'),
  category = COALESCE(category, 'КИП и автоматика'),
  next_maintenance_date = COALESCE(next_maintenance_date, (CURRENT_DATE + INTERVAL '60 days')::date)
WHERE name = 'Координатно-измерительная машина' AND (description IS NULL OR description = '');
