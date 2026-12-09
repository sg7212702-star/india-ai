import unittest

from benchmark_config import MAX_SEED, frame_timing, validate_scene_seed


class BenchmarkConfigTests(unittest.TestCase):
    def test_accepts_seed_bounds(self):
        self.assertEqual(validate_scene_seed(0), 0)
        self.assertEqual(validate_scene_seed(MAX_SEED), MAX_SEED)

    def test_rejects_bool_float_and_out_of_range_seed(self):
        for value in (True, 1.5, -1, MAX_SEED + 1):
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_scene_seed(value)

    def test_reports_frame_span_separately_from_nominal_duration(self):
        timing = frame_timing(41, 16)
        self.assertEqual(timing["frame_span_seconds"], 2.5)
        self.assertEqual(timing["encoded_nominal_duration_seconds"], 2.5625)

    def test_rejects_invalid_timing(self):
        for count, fps in ((0, 16), (41, 0), (True, 16)):
            with self.subTest(count=count, fps=fps), self.assertRaises(ValueError):
                frame_timing(count, fps)


if __name__ == "__main__":
    unittest.main()
