-- LocalFix seed data for Supabase PostgreSQL.

-- Insert 7 categories (ignore if already seeded).
INSERT INTO categories (id, name, slug, description, icon, is_active) VALUES
  (1, 'Plumbing', 'plumbing', 'Pipe leaks, faucets, drains, and water heater repairs.', 'plumbing', 1),
  (2, 'Electrical', 'electrical', 'Wiring, circuit breakers, switches, and lighting installation.', 'electrical_services', 1),
  (3, 'Carpentry', 'carpentry', 'Furniture repair, doors, shelves, and custom woodwork.', 'carpenter', 1),
  (4, 'Painting', 'painting', 'Interior and exterior wall painting, touch-ups, and waterproofing.', 'format_paint', 1),
  (5, 'AC Repair', 'ac-repair', 'AC servicing, gas refill, filter cleaning, and cooling fixes.', 'ac_unit', 1),
  (6, 'Cleaning', 'cleaning', 'Deep home cleaning, kitchen, bathroom, and sofa sanitization.', 'cleaning_services', 1),
  (7, 'Pest Control', 'pest-control', 'Safe home treatment for cockroaches, termites, and rodents.', 'pest_control', 1)
ON CONFLICT (id) DO NOTHING;

-- Insert sub-services for each category.
INSERT INTO services (id, category_id, name, description, base_price, duration_mins, is_active) VALUES
  -- Plumbing (category_id = 1)
  (1, 1, 'Tap & Mixer Repair', 'Fix dripping taps, worn washers, and bathroom mixers.', 350.00, 45, 1),
  (2, 1, 'Drain Unclogging', 'Clear blocked kitchen sinks, bathroom drains, and traps.', 499.00, 60, 1),
  (3, 1, 'Pipe Leak Detection & Fix', 'Locate and seal leaking supply or waste pipes.', 650.00, 75, 1),

  -- Electrical (category_id = 2)
  (4, 2, 'Switchboard & Socket Repair', 'Replace faulty switches, sockets, and regulators.', 300.00, 45, 1),
  (5, 2, 'Ceiling Fan Installation', 'Mount and wire new ceiling or exhaust fans safely.', 450.00, 60, 1),
  (6, 2, 'MCB & Short Circuit Fix', 'Diagnose tripping breakers and restore safe power.', 600.00, 60, 1),

  -- Carpentry (category_id = 3)
  (7, 3, 'Door Hinge & Lock Repair', 'Align sagging doors and repair or replace door locks.', 400.00, 60, 1),
  (8, 3, 'Furniture Assembly', 'Assemble beds, wardrobes, study tables, and shelves.', 700.00, 90, 1),
  (9, 3, 'Cupboard & Drawer Fix', 'Repair sliding channels, hinges, and cabinet handles.', 450.00, 60, 1),

  -- Painting (category_id = 4)
  (10, 4, 'Single Room Wall Painting', 'Two coats of interior emulsion for one standard room.', 2499.00, 240, 1),
  (11, 4, 'Waterproof Dampness Patch', 'Treat wall dampness and apply protective primer coat.', 1200.00, 120, 1),
  (12, 4, 'Door & Grill Polish', 'Sand and repaint wooden doors or metal window grills.', 850.00, 90, 1),

  -- AC Repair (category_id = 5)
  (13, 5, 'Split AC Foam-Jet Service', 'Deep clean indoor/outdoor coils, filters, and drain line.', 599.00, 60, 1),
  (14, 5, 'AC Gas Refill & Leak Check', 'Pressure test, seal leaks, and top up refrigerant.', 2200.00, 90, 1),
  (15, 5, 'AC Not Cooling Inspection', 'Full diagnostic check for compressor, PCB, and thermostat.', 350.00, 45, 1),

  -- Cleaning (category_id = 6)
  (16, 6, 'Bathroom Deep Cleaning', 'Descale tiles, fittings, exhaust fan, and sanitize fixtures.', 549.00, 60, 1),
  (17, 6, 'Kitchen Degreasing & Clean', 'Clean chimney hood, stove, cabinets, and tiled backsplash.', 999.00, 120, 1),
  (18, 6, 'Full 2BHK Deep Cleaning', 'Complete floor scrubbing, dusting, and room sanitization.', 2999.00, 240, 1),

  -- Pest Control (category_id = 7)
  (19, 7, 'Cockroach & Ant Gel Treatment', 'Odorless kitchen and bathroom gel + spray barrier.', 799.00, 60, 1),
  (20, 7, 'Termite Wood Treatment', 'Targeted drill-fill-seal barrier for wooden frames.', 1999.00, 120, 1),
  (21, 7, 'Bed Bug Room Treatment', 'Two-step spray treatment for mattresses and upholstery.', 1299.00, 90, 1)
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('categories', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL)
FROM categories;
SELECT setval(pg_get_serial_sequence('services', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL)
FROM services;
