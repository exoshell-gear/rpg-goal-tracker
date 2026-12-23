-- Additive geography and independent disruption. Retain the original clock/history.
CREATE OR REPLACE FUNCTION world.geography(s jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE f text; n int; front_count int; road_d int; blight int; nodes jsonb; links jsonb; units jsonb;
BEGIN
 s:='{"roadDamage":0,"farmBlight":0,"goblinFront":"camp","geographyVersion":1}'::jsonb||s;
 f:=s->>'goblinFront';n:=(s->>'goblinFighters')::int;front_count:=CASE WHEN f='camp' THEN 0 ELSE greatest(0,least(n,coalesce((s->>'goblinFrontCount')::int,ceil(n/2.0)::int))) END;
 road_d:=(s->>'roadDamage')::int;blight:=(s->>'farmBlight')::int;
 nodes:=jsonb_build_array(
 jsonb_build_object('id','village','name','Briarwatch','x',2,'y',2,'control',s->>'control','resource','defense'),
 jsonb_build_object('id','farm','name','Barleybrook Farm','x',1,'y',3,'control',s->>'farmControl','resource','food'),
 jsonb_build_object('id','woods','name','Moonbarrow Woods','x',1,'y',1,'control',s->>'woodsControl','resource','wood and mana'),
 jsonb_build_object('id','mine','name','Ironhill Mine','x',3,'y',1,'control',s->>'mineControl','resource','ore'),
 jsonb_build_object('id','road','name','East Road','x',4,'y',2,'control',CASE WHEN s->>'relations'='war' THEN 'contested' ELSE 'shared' END,'resource','trade'),
 jsonb_build_object('id','camp','name','Goblin camp','x',4,'y',0,'control','goblins'),
 jsonb_build_object('id','peak','name','Dragon’s Peak','x',0,'y',0,'control','dragon'),
 jsonb_build_object('id','rift','name','Ashen Hollow','x',0,'y',2,'control','wild'));
 links:='[["village","farm"],["village","woods"],["village","mine"],["village","road"],["woods","peak"],["woods","rift"],["woods","farm"],["mine","camp"],["mine","road"],["camp","road"],["rift","farm"]]'::jsonb;
 units:=jsonb_build_array(jsonb_build_object('faction','village guard','at','village','count',(s->>'warriors')::int),jsonb_build_object('faction','goblin fighters','at','camp','count',n-front_count),jsonb_build_object('faction','goblin fighters','at',f,'count',front_count),jsonb_build_object('faction','monsters','at','woods','count',(s->>'forestMonsters')::int),jsonb_build_object('faction','raiders','at','road','count',(s->>'roadRaiders')::int),jsonb_build_object('faction','dragon','at','peak','count',1));
 RETURN s||jsonb_build_object('goblinFrontCount',front_count,'map',jsonb_build_object('nodes',nodes,'links',links,'units',units,'roadBlocked',road_d>=4 OR (s->>'roadRaiders')::int>=6 OR s->>'relations'='war' OR s->>'control'='goblins'));
END $$;

CREATE OR REPLACE FUNCTION world.geography_tick(input jsonb,n bigint,a int,b int,c int,d int) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s jsonb:=world.geography(input); r jsonb; h int:=((n+7)%24)::int; damage int; blight int; front text; lines text[]:=ARRAY[]::text[];
BEGIN
 damage:=(s->>'roadDamage')::int;blight:=(s->>'farmBlight')::int;front:=s->>'goblinFront';
 -- Independent weather, migration and faction movement. Effects are real stock/access constraints.
 IF h=7 AND s->>'weather'='storm' AND c>=4 THEN damage:=least(8,damage+2);s:=s||jsonb_build_object('defense',greatest(0,(s->>'defense')::int-2));lines:=array_append(lines,'A storm damages the East Road and village fortifications.'); END IF;
 IF h=8 AND s->>'weather'='dry' AND d>=4 THEN blight:=least(8,blight+2);lines:=array_append(lines,'Dry conditions spread blight through the fields.'); END IF;
 IF h=12 AND damage>0 AND (s->>'roadRaiders')::int<4 AND s->>'relations'<>'war' AND s->>'control'='villagers' AND (s->>'craftsmen')::int>0 AND (s->>'wood')::int>=2 THEN damage:=greatest(0,damage-2);s:=s||jsonb_build_object('wood',(s->>'wood')::int-2);lines:=array_append(lines,'Workers spend timber repairing the road.'); END IF;
 IF h=13 AND blight>0 AND s->>'weather'<>'dry' AND s->>'farmControl'='villagers' AND (s->>'workers')::int>0 THEN blight:=greatest(0,blight-1);lines:=array_append(lines,'Farmers contain some crop blight.'); END IF;
 IF h%4=0 THEN
  front:=CASE WHEN s->>'relations'='war' THEN CASE b WHEN 1 THEN 'farm' WHEN 2 THEN 'mine' WHEN 3 THEN 'woods' WHEN 4 THEN 'road' ELSE 'village' END WHEN s->>'relations'='uneasy' THEN CASE b WHEN 1 THEN 'woods' WHEN 2 THEN 'farm' WHEN 3 THEN 'road' ELSE 'camp' END ELSE 'camp' END;
  IF front<>s->>'goblinFront' AND (s->>'goblinFighters')::int>0 THEN lines:=array_append(lines,format('Goblin fighters reposition toward %s.',front)); END IF;
 END IF;
 IF front<>s->>'goblinFront' THEN s:=s-'goblinFrontCount'; END IF;
 s:=s||jsonb_build_object('roadDamage',damage,'farmBlight',blight,'goblinFront',front);
 r:=world.adventure_tick(s,n,a,b,c,d);
 IF (r->'state'->>'goblinFighters') IS DISTINCT FROM (s->>'goblinFighters') THEN s:=(r->'state')-'goblinFrontCount'; ELSE s:=r->'state'; END IF;

 RETURN jsonb_build_object('state',world.geography(s),'kind',r->>'kind','summary',concat_ws(' ',r->>'summary',nullif(array_to_string(lines,' '),'')));
END $$;

