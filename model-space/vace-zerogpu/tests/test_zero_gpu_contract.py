import ast
import unittest
from pathlib import Path


APP = Path(__file__).resolve().parents[1] / "app.py"


class ZeroGPUImportOrderTests(unittest.TestCase):
    def test_spaces_is_first_third_party_import(self):
        tree = ast.parse(APP.read_text(encoding="utf-8"))
        imports = []
        for node in tree.body:
            if isinstance(node, ast.Import):
                imports.extend(alias.name.split(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module:
                imports.append(node.module.split(".")[0])

        third_party = [name for name in imports if name not in {
            "os", "re", "tempfile", "time", "pathlib"
        }]
        self.assertTrue(third_party, "Expected third-party imports")
        self.assertEqual(third_party[0], "spaces")
        self.assertLess(third_party.index("spaces"), third_party.index("torch"))

    def test_model_is_registered_on_cuda_at_module_scope(self):
        source = APP.read_text(encoding="utf-8")
        self.assertIn("pipe.to(\"cuda\")", source)
        self.assertIn("@spaces.GPU(duration=240)", source)

    def test_inference_runs_inside_decorated_function(self):
        tree = ast.parse(APP.read_text(encoding="utf-8"))
        gpu_functions = [
            node for node in tree.body
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
            and any(
                isinstance(dec, ast.Call)
                and isinstance(dec.func, ast.Attribute)
                and isinstance(dec.func.value, ast.Name)
                and dec.func.value.id == "spaces"
                and dec.func.attr == "GPU"
                for dec in node.decorator_list
            )
        ]
        self.assertTrue(gpu_functions, "Expected a spaces.GPU-decorated function")
        function_source = ast.get_source_segment(APP.read_text(encoding="utf-8"), gpu_functions[0])
        self.assertIn("pipe(", function_source)


if __name__ == "__main__":
    unittest.main()
