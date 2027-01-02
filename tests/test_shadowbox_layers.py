import argparse
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np
from PIL import Image

from scripts import process_shadowbox_v3 as layers


def make_spec(pack="sample"):
    return {
        "packId": pack, "series": "Print", "seriesCn": "印画", "faction": "Studio", "accent": "#112233",
        "cards": [
            {
                "slot": f"{n:02d}", "code": f"P-{n:02d}", "titleCn": f"印画{n}", "titleEn": f"Print {n}",
                "accent": "#112233", "accentSecondary": "#332211", "rarity": "CHASE" if n == 12 else "SR",
            }
            for n in range(1, 13)
        ],
    }


def fixture_render(spec, card, raw, prefix, engines, tmp_dir, out_dir, qa_dir):
    entry = {"packId": spec["packId"], **card, "sampledPalette": dict.fromkeys(
        ("bgTop", "bgMid", "bgBottom", "ink"), "#112233"
    ), "closeupCrop": {"cx": 0.5, "cy": 0.3, "span": 0.4}}
    for channel in layers.CHANNELS:
        filename = f"{prefix}_{channel}.webp"
        (out_dir / filename).write_bytes(raw.read_bytes())
        entry[channel + "Src"] = filename
    (qa_dir / f"qa_{prefix}.jpg").write_bytes(b"QA")
    return entry


class BatchTests(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.root = Path(root.name)
        self.args = argparse.Namespace(
            spec=[self.root / "sample.json"], raw_root=self.root / "raw", out_root=self.root / "output",
            qa_root=self.root / "qa", only="", version_tag="e12", resume=True, available=True, verify=False,
        )
        self.spec = make_spec()
        self.args.spec[0].write_text(json.dumps(self.spec))
        self.out = self.args.out_root / "sample"
        self.raw = self.args.raw_root / "sample"
        self.raw.mkdir(parents=True)
        for n in ("04", "12"):
            (self.raw / f"V3-{n}.png").write_bytes(n.encode())
        self.engine = self.enterContext(patch.object(layers, "LocalShadowboxEngines"))
        self.render = self.enterContext(patch.object(layers, "render_card", side_effect=fixture_render))

    def rows(self):
        return json.loads((self.out / "pack_manifest.json").read_text())

    def test_individual_slot_preserves_order_version_and_number(self):
        self.args.only = "12"
        layers.run_batch(self.args)
        self.args.only = "4"
        self.args.version_tag = "e13"
        layers.run_batch(self.args)
        self.assertEqual([row["fullSrc"] for row in self.rows()], ["card_04_e13_full.webp", "card_12_e12_full.webp"])
        snippet = (self.out / "catalog_snippet.ts").read_text()
        self.assertIn("04/12", snippet)
        self.assertIn("12/12", snippet)
        self.assertIn("number: 12,", snippet)
        self.assertIn("coverCardIndex: 1,", snippet)

    def test_resume_validates_inputs_spec_all_layers_and_qa(self):
        layers.run_batch(self.args)
        self.assertEqual(self.render.call_count, 2)
        self.render.reset_mock()
        self.engine.reset_mock()
        layers.run_batch(self.args)
        self.engine.assert_not_called()
        self.render.assert_not_called()
        (self.out / "card_12_e12_fore.webp").unlink()
        (self.args.qa_root / "sample" / "qa_card_04_e12.jpg").write_bytes(b"broken")
        layers.run_batch(self.args)
        self.assertEqual(self.render.call_count, 2)
        self.spec["cards"][3]["titleCn"] = "另一版"
        self.args.spec[0].write_text(json.dumps(self.spec))
        (self.raw / "V3-12.png").write_bytes(b"new source")
        layers.run_batch(self.args)
        self.assertEqual(self.render.call_count, 4)
        self.assertEqual(self.rows()[0]["titleCn"], "另一版")
        self.args.only, self.args.verify, self.args.available = "04,12", True, False
        layers.run_batch(self.args)
        (self.out / "card_04_e12_far.webp").write_bytes(b"tampered")
        with self.assertRaisesRegex(ValueError, "stale or incomplete"):
            layers.run_batch(self.args)
        self.assertEqual(self.render.call_count, 4)

    def test_interrupted_failure_preserves_preceding_card(self):
        def fail_last(*args):
            if args[1]["slot"] == "12":
                raise RuntimeError("interrupted")
            return fixture_render(*args)
        self.render.side_effect = fail_last
        with self.assertRaisesRegex(RuntimeError, "interrupted"):
            layers.run_batch(self.args)
        self.assertEqual([row["slot"] for row in self.rows()], ["04"])
        self.render.side_effect = fixture_render
        layers.run_batch(self.args)
        self.assertEqual(self.render.call_count, 3)

    def test_contour_revision_only_invalidates_affected_card(self):
        layers.run_batch(self.args)
        self.render.reset_mock()
        self.spec["cards"][3]["heroInclude"] = [[[0.1, 0.2], [0.15, 0.2], [0.15, 0.3]]]
        self.args.spec[0].write_text(json.dumps(self.spec))
        layers.run_batch(self.args)
        self.render.assert_called_once()
        self.assertEqual(self.render.call_args.args[1]["slot"], "04")

    def test_multiple_specs_load_engines_once_and_preserve_separate_packs(self):
        extra = self.root / "second.json"
        extra.write_text(json.dumps(make_spec("second")))
        self.args.spec.append(extra)
        self.args.cpu_threads = 1
        (self.args.raw_root / "second").mkdir()
        (self.args.raw_root / "second" / "V3-04.png").write_bytes(b"second")
        layers.run_batch(self.args)
        self.engine.assert_called_once()
        self.assertEqual(self.engine.call_args.args[1], 1)
        self.assertEqual(self.engine.return_value.release_buffers.call_count, 3)
        self.assertEqual(self.render.call_count, 3)
        other = json.loads((self.args.out_root / "second" / "pack_manifest.json").read_text())
        self.assertEqual([(row["packId"], row["slot"]) for row in other], [("second", "04")])
        self.assertEqual(len(self.rows()), 2)
        self.args.available = False
        self.args.verify = True
        with self.assertRaisesRegex(FileNotFoundError, "slot 01"):
            layers.run_batch(self.args)

    def test_invalid_keys_do_not_write_files(self):
        self.args.only = "04,99"
        with self.assertRaisesRegex(ValueError, "unknown"):
            layers.run_batch(self.args)
        self.args.version_tag = "../../escape"
        with self.assertRaisesRegex(ValueError, "Invalid version"):
            layers.run_batch(self.args)
        self.spec["packId"] = "../escape"
        with self.assertRaisesRegex(ValueError, "packId"):
            layers.validate_spec(self.spec, set())
        self.spec["packId"] = "sample"
        self.spec["cards"][-1]["slot"] = "01"
        with self.assertRaisesRegex(ValueError, "duplicate"):
            layers.validate_spec(self.spec, set())
        self.assertFalse(self.out.exists())

    def test_three_digit_slots_and_middle_gaps_preserve_card_numbers(self):
        gapped = {
            "packId": "yor", "series": "YOR", "seriesCn": "约尔", "faction": "SPY", "accent": "#cf344a",
            "cards": [
                {
                    "slot": slot, "code": f"YC-{slot}", "titleCn": f"约尔{slot}", "titleEn": f"Yor {slot}",
                    "accent": "#cf344a", "accentSecondary": "#efbe59", "rarity": "CHASE" if slot in ("13", "40", "100") else "SR",
                }
                for slot in ("01", "13", "40", "99", "100")
            ],
        }
        spec_path = self.root / "yor.json"
        spec_path.write_text(json.dumps(gapped))
        raw_dir = self.args.raw_root / "yor"
        raw_dir.mkdir(parents=True)
        for slot in ("01", "13", "40", "99", "100"):
            (raw_dir / f"V3-{slot}.png").write_bytes(slot.encode())
        args = argparse.Namespace(
            spec=[spec_path], raw_root=self.args.raw_root, out_root=self.args.out_root,
            qa_root=self.args.qa_root, only="13,40,99,100", version_tag="r13a",
            resume=True, available=False, verify=False,
        )
        layers.run_batch(args)
        rows = json.loads((self.args.out_root / "yor" / "pack_manifest.json").read_text())
        self.assertEqual([r["slot"] for r in rows], ["13", "40", "99", "100"])
        snippet = (self.args.out_root / "yor" / "catalog_snippet.ts").read_text()
        for n in (13, 40, 99, 100):
            self.assertIn(f"number: {n},", snippet)
        # Verify --only 100 works with --verify
        args.only, args.verify = "100", True
        layers.run_batch(args)


class ContourTests(unittest.TestCase):
    corner = [[0, 0], [0.12, 0], [0.12, 0.18], [0, 0.18]]
    lower = [[0.83, 0.85], [1, 0.85], [1, 1], [0.83, 1]]

    def test_invalid_contours_rejected_before_inference(self):
        spec = make_spec()
        card = spec["cards"][0]
        for bad in (None, [], [1], [[1, 2, 3]], [[[0, 0], [1, 1]]], [[[0, 0], [1, 0], [2, 0]]],
                    [[[0, 0], [0.5, 0.5], [1, 1]]], [[[0, 0], [1, 0], [0, float("nan")]]]):
            card["foreContours"] = bad
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "foreContours"):
                layers.validate_spec(spec, set())
        card.pop("foreContours")
        card["replaceFore"] = True
        with self.assertRaisesRegex(ValueError, "replaceFore"):
            layers.validate_spec(spec, set())
        card["foreContours"] = [self.corner, self.lower]
        layers.validate_spec(spec, set())
        spec["heroInclude"] = [self.corner]
        with self.assertRaisesRegex(ValueError, "individual cards"):
            layers.validate_spec(spec, set())

    def test_hero_include_exclude_and_identity(self):
        original = np.full((280, 200), 0.5, np.float32)
        self.assertIs(layers.refine_hero(original, {}), original)
        changed = layers.refine_hero(original, {"heroInclude": [self.corner], "heroExclude": [self.lower]})
        self.assertAlmostEqual(changed[12, 8], 1)
        self.assertAlmostEqual(changed[270, 195], 0)
        self.assertEqual(changed[140, 100], 0.5)
        self.assertTrue((original == 0.5).all())

    def test_additive_and_replacement_protect_face_and_silhouette(self):
        engine = Mock()
        art = np.zeros((280, 200, 3), np.uint8)
        hero = np.zeros((280, 200), np.float32)
        hero[235:, 165:185] = 1
        auto = np.zeros_like(hero)
        auto[240, 6] = 1
        face = [[0.45, 0.19], [0.48, 0.19], [0.48, 0.24], [0.45, 0.24]]
        card = {"slot": "01", "foreContours": [self.corner, self.lower, face]}
        with patch.object(layers, "extract_extreme_foreground_l4", return_value=auto):
            automatic = layers.foreground_mask(art, hero, 0.5, 0.2, {}, engine)
            augmented = layers.foreground_mask(art, hero, 0.5, 0.2, card, engine)
            self.assertIs(automatic, auto)
            self.assertEqual(augmented[240, 6], 1)
            engine.predict_depth.reset_mock()
            card["replaceFore"] = True
            replaced = layers.foreground_mask(art, hero, 0.5, 0.2, card, engine)
            engine.predict_depth.assert_not_called()
            self.assertEqual(replaced[240, 6], 0)
            for result in (augmented, replaced):
                self.assertAlmostEqual(result[11, 5], 1)
                self.assertAlmostEqual(result[267, 196], 1)
                self.assertEqual(result[63, 94], 0)
                self.assertEqual(result[267, 175], 0)
            card["foreContours"] = [face]
            with self.assertRaisesRegex(ValueError, "after protecting"):
                layers.foreground_mask(art, hero, 0.5, 0.2, card, engine)

    @unittest.skipUnless(Path("/System/Library/Fonts/Supplemental/Songti.ttc").exists(), "macOS fonts")
    def test_corrections_reach_all_layers_after_fitting(self):
        spec = make_spec()
        card = spec["cards"][0]
        card.update(heroInclude=[self.corner], foreContours=[self.lower], replaceFore=True)
        engine = Mock()
        hero = np.zeros((1176, 840), np.float32)
        hero[230:960, 340:510] = 1
        engine.extract_hero_mask.return_value = hero, {"cx": 0.5, "cy": 0.3, "faceDetected": True}
        engine.inpaint_lama.side_effect = lambda rgb, mask: rgb
        engine.predict_depth.return_value = np.zeros_like(hero)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            raw = root / "source.png"
            Image.new("RGB", (840, 1176), (118, 140, 172)).save(raw)
            layers.render_card(spec, card, raw, "sample", engine, root, root, root)
            engine.predict_depth.assert_called_once()
            removed = engine.inpaint_lama.call_args_list[0].args[1]
            self.assertEqual((removed[25, 30], removed[1100, 810]), (255, 255))
            for name in layers.CHANNELS:
                with Image.open(root / f"sample_{name}.webp") as im:
                    self.assertEqual(im.size, (840, 1176))
                    if name == "near":
                        self.assertEqual(im.getpixel((30, 25))[3], 255)
                    if name == "fore":
                        self.assertEqual(im.getpixel((810, 1100))[3], 255)
            self.assertTrue((root / "qa_sample.jpg").exists())


class LayoutTests(unittest.TestCase):
    def test_lossless_fit_cache_tracks_source_and_framing_but_not_contours(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            raw = root / "source.png"
            Image.new("RGB", (840, 1176), (29, 133, 17)).save(raw)
            spec = make_spec()
            card = spec["cards"][0]
            engine = Mock()
            engine.vision = {"cx": 0.3, "cy": 0.2}
            alpha = np.full((1176, 840), 0.63523, dtype=np.float32)
            engine.extract_hero_mask.side_effect = lambda *args: (alpha, dict(engine.vision))

            def run():
                return layers.prepare_artwork(spec, card, raw, lambda: engine, root, root)

            rgb, mask, original, status = run()
            self.assertEqual(status, "new fit")
            card["foreContours"] = [ContourTests.corner]
            reused, matte, info, status = run()
            self.assertEqual(status, "reused fit")
            self.assertEqual(original, info)
            np.testing.assert_array_equal(reused, rgb)
            np.testing.assert_array_equal(matte, mask)
            engine.extract_hero_mask.assert_called_once()
            card["heroMask"] = "vision"
            self.assertEqual(run()[-1], "new fit")
            Image.new("RGB", (840, 1176), (17, 127, 26)).save(raw)
            self.assertEqual(run()[-1], "new fit")
            (root / "sample" / "card_01.npz").write_bytes(b"corrupt")
            self.assertEqual(run()[-1], "new fit")
            self.assertEqual(engine.extract_hero_mask.call_count, 4)

    def test_spread_maps_both_outer_strips_and_leaves_the_middle_untouched(self):
        for left, right in ((100, 0), (0, 94), (88, 89), (240, 11)):
            axis = layers.margin_axis(620, left, right, 0.16, 0.25)
            self.assertEqual(len(axis), left + 620 + right)
            self.assertEqual(axis[0], 0)
            self.assertEqual(axis[-1], 619)
            self.assertTrue((np.diff(axis) > 0).all())
            np.testing.assert_array_equal(axis[left + 100:left + 464], np.arange(100, 464))

    def test_spread_keeps_edge_objects_continuous_on_wide_bleed(self):
        src = np.full((1536, 1024, 3), (21, 31, 100), np.uint8)
        engine = Mock()
        def segment(image, *args):
            h, w = image.shape[:2]
            alpha = np.zeros((h, w), dtype=np.float32)
            alpha[h // 4 : h * 3 // 4, :] = 1
            return alpha, {"cx": 0.5, "cy": 0.25, "faceDetected": True}
        engine.extract_hero_mask.side_effect = segment
        edges = {"left": 0.19, "right": 0.18, "top": 0.07, "bottom": 0.1}
        options = {"fit": "bleed", "artHeight": 0.86, "edgeSpread": edges}
        rgb, mask, face = layers.fit_artwork(src, engine, Path(), "art", options)
        self.assertEqual(rgb.shape, (1176, 840, 3))
        self.assertEqual(mask.shape, (1176, 840))
        self.assertTrue((mask[560] == 1).all())
        self.assertAlmostEqual(face["cx"], 0.5)
        engine.inpaint_lama.assert_not_called()
        edges["top"] = 0.3
        with self.assertRaisesRegex(ValueError, "face"):
            layers.fit_artwork(src, engine, Path(), "art", options)

    def test_spread_requires_valid_margin_widths(self):
        spec = make_spec()
        spec["fit"] = "bleed"
        card = spec["cards"][0]
        for value in (None, [], {}, {"up": 0.2}, {"top": 0.45}, {"left": False}, {"bottom": -0.1}):
            card["edgeSpread"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "edgeSpread"):
                layers.validate_spec(spec, set())

    def test_train_at_one_edge_stays_flush_with_card_edge(self):
        source = np.full((1536, 1024, 3), 178, np.uint8)
        engine = Mock()
        engine.inpaint_lama.side_effect = lambda rgb, mask: np.zeros_like(rgb)
        for side in ("left", "right"):
            def segment(image, *args):
                h, w = image.shape[:2]
                alpha = np.zeros((h, w), dtype=np.float32)
                alpha[h // 5 : h * 4 // 5, w // 3 : w * 2 // 3] = 1
                alpha[h // 2 : h * 4 // 5, : w // 2] = 1
                if side == "right":
                    alpha = np.fliplr(alpha).copy()
                return alpha, {"cx": 0.5, "cy": 0.25}

            engine.extract_hero_mask.side_effect = segment
            _, mask, face = layers.fit_artwork(source, engine, Path(), "edge", {"fit": "bleed", "artHeight": 0.85})
            self.assertEqual(mask[610, 0 if side == "left" else -1], 1)
            self.assertAlmostEqual(face["cx"], (333 if side == "left" else 507) / 840)

    def test_auto_fit_protects_full_height_and_recenters_face(self):
        source = np.full((1536, 1024, 3), (17, 42, 119), np.uint8)
        engine = Mock()

        def segment(image, *args):
            h, w = image.shape[:2]
            alpha = np.zeros((h, w), dtype=np.float32)
            alpha[:, w // 3 : w * 2 // 3] = 1
            return alpha, {"cx": 0.5, "cy": 0.1}

        engine.extract_hero_mask.side_effect = segment
        engine.inpaint_lama.side_effect = lambda rgb, mask: np.zeros_like(rgb)
        result, mask, face = layers.fit_artwork(source, engine, Path(), "card", {"fit": "auto"})
        self.assertEqual(result.shape, (1176, 840, 3))
        active = np.flatnonzero(mask.any(axis=1))
        self.assertEqual((active[0], active[-1]), (95, 1042))
        self.assertAlmostEqual(face["cx"], 0.5)
        self.assertAlmostEqual(face["cy"], (95 + 0.1 * 948) / 1176)
        np.testing.assert_array_equal(result[95, 420], [119, 42, 17])
        np.testing.assert_array_equal(result[1042, 420], [119, 42, 17])

    @unittest.skipUnless(Path("/System/Library/Fonts/Supplemental/Songti.ttc").exists(), "macOS fonts")
    def test_long_titles_fit_or_fail_clearly(self):
        def layout(title):
            return layers.render_luxury_glass_typography(
                "GNS-A123-12-EX", title, "THE MIDNIGHT · VARIATIONS ON A CONSTELLATION IN PORCELAIN",
                "TRAVELERS OF THE GREAT MOUNTAIN RANGE", "CHASE", "#723c67",
            )
        img = layout("天际群星与深蓝夜幕交织的夏夜")
        self.assertEqual(img.size, (840, 1176))
        alpha = np.asarray(img)[:, :, 3]
        _, cols = np.nonzero(alpha > 200)
        self.assertGreater(cols.min(), 42)
        self.assertLess(cols.max(), 798)
        with self.assertRaisesRegex(ValueError, "Shorten"):
            layout("过长的标题" * 50)

    @unittest.skipUnless(Path("/System/Library/Fonts/Supplemental/Songti.ttc").exists(), "macOS fonts")
    def test_editorial_light_typography_theme_and_dark_regression(self):
        args = ("G0A2B-19-EX", "星轨手记", "CELESTIAL DIARY", "GENSHIN IMPACT · YELAN", "CHASE", "#357ed9")
        dark_default = layers.render_luxury_glass_typography(*args)
        dark_explicit = layers.render_luxury_glass_typography(*args, typography_theme="dark")
        light = layers.render_luxury_glass_typography(*args, typography_theme="editorial-light")

        self.assertEqual(dark_default.mode, "RGBA")
        self.assertEqual(dark_default.size, (840, 1176))
        self.assertEqual(light.mode, "RGBA")
        self.assertEqual(light.size, (840, 1176))
        np.testing.assert_array_equal(np.asarray(dark_default), np.asarray(dark_explicit))

        light_arr = np.asarray(light)
        dark_arr = np.asarray(dark_default)

        # Light ivory frosted veil at top & bottom (far from text glyphs); dark navy scrim on dark theme
        top_light = light_arr[4, 420]
        bot_light = light_arr[1170, 420]
        top_dark = dark_arr[4, 420]
        bot_dark = dark_arr[1170, 420]
        self.assertTrue(all(int(c) >= 240 for c in top_light[:3]), f"Expected light ivory top veil: {top_light}")
        self.assertGreater(int(top_light[3]), 100)
        self.assertTrue(all(int(c) >= 240 for c in bot_light[:3]), f"Expected light ivory bottom veil: {bot_light}")
        self.assertGreater(int(bot_light[3]), 150)
        self.assertTrue(all(int(c) <= 30 for c in top_dark[:3]), f"Expected dark top scrim: {top_dark}")
        self.assertTrue(all(int(c) <= 30 for c in bot_dark[:3]), f"Expected dark bottom scrim: {bot_dark}")
        # Center canvas stays completely transparent
        self.assertEqual(int(light_arr[588, 420, 3]), 0)
        self.assertEqual(int(dark_arr[588, 420, 3]), 0)

        # Bottom CN title region: crisp dark obsidian ink on editorial-light vs bright cream on dark
        cn_band_light = light_arr[1055:1115, 220:620]
        cn_band_dark = dark_arr[1055:1115, 220:620]
        dark_ink_pixels = (cn_band_light[:, :, 3] > 210) & (cn_band_light[:, :, :3].max(axis=2) < 60)
        cream_ink_pixels = (cn_band_dark[:, :, 3] > 210) & (cn_band_dark[:, :, :3].min(axis=2) > 220)
        self.assertGreater(int(dark_ink_pixels.sum()), 400)
        self.assertGreater(int(cream_ink_pixels.sum()), 400)

        with self.assertRaisesRegex(ValueError, "Unsupported typography_theme"):
            layers.render_luxury_glass_typography(*args, typography_theme="sepia")

    def test_poster_parallax_depth_and_typography_theme_in_snippet_and_validation(self):
        spec = make_spec("poster_pack")
        spec["cards"][11]["typographyTheme"] = "editorial-light"
        spec["cards"][11]["parallaxDepth"] = 1.55
        layers.validate_spec(spec, set())

        entries = [
            {
                "packId": "poster_pack",
                **card,
                "sampledPalette": dict.fromkeys(("bgTop", "bgMid", "bgBottom", "ink"), "#f7f5f0"),
                "closeupCrop": {"cx": 0.5, "cy": 0.25, "span": 0.38},
                "fullSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_full.webp",
                "farSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_far.webp",
                "midSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_mid.webp",
                "nearSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_near.webp",
                "foreSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_fore.webp",
                "lineartSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_lineart.webp",
                "textSrc": f"/assets/v3-shadowbox/poster_pack/card_{card['slot']}_r14a_text.webp",
            }
            for card in (spec["cards"][0], spec["cards"][11])
        ]
        snippet = layers.emit_ts_snippet(spec, entries)
        self.assertIn("parallaxDepth: 2.25,", snippet)
        self.assertIn("parallaxDepth: 1.55,", snippet)
        self.assertIn("foilWeight: 0.86,", snippet)

        spec["cards"][11]["typographyTheme"] = "unknown"
        with self.assertRaisesRegex(ValueError, "typographyTheme"):
            layers.validate_spec(spec, set())
        spec["cards"][11]["typographyTheme"] = "editorial-light"
        spec["cards"][11]["parallaxDepth"] = 9.0
        with self.assertRaisesRegex(ValueError, "parallaxDepth"):
            layers.validate_spec(spec, set())


if __name__ == "__main__":
    unittest.main()
