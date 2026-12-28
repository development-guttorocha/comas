import assert from "node:assert/strict";
import { test } from "node:test";
import { guessNiche } from "./nicheGuess";
import { NICHES } from "./niches";

test("adivinha o nicho pelo texto e não chuta quando não há sinal", () => {
  assert.equal(guessNiche("Ana Souza Nutrição. Nutricionista, dieta sem terrorismo, alimentação de verdade"), "nutricao");
  assert.equal(guessNiche("Escritório de advocacia. Advogados especialistas em direito do trabalho"), "advocacia");
  assert.equal(guessNiche("Página inicial"), null);
  assert.ok(NICHES.some(n => n.id === "advocacia"));
});
