# Efeitos decorativos dos sites

**Decisão (16/12/2026):** nenhum shader externo entra nas páginas dos clientes. As linhas da capa de Educação e a luz da faixa de contato de Estética são SVG e CSS próprios, sem dependência nova.

## O que foi avaliado

| Componente no 21st.dev | Licença | Custo no celular | Resultado |
| --- | --- | --- | --- |
| *Shader Lines* (`@designali-in`) | Nenhuma licença exibida | Carrega Three.js r89 de um CDN de terceiros (133 KB comprimidos) | Recusado |
| *Grainy Light Leak* (`@kedhareswer`) | MIT | WebGL2 em tela cheia, redesenhado a cada quadro, com reação ao ponteiro | Não adotado |

O segundo tem licença compatível. Ficou de fora porque mantém a placa gráfica ocupada por um detalhe de borda, usa cores que não seguem o tema da página e o código completo exige conta no site.

## O que usamos

- **Linhas de caderno** (`.sp-lines`): 15 traços SVG calculados uma vez em `lib/site/effects.ts`, só na área de ilustração da capa.
- **Luz de borda** (`.sp-light`): dois gradientes nas bordas da faixa de contato, longe do texto.

## Regras

- O padrão é parado. A entrada só roda a partir de 1024 px de largura e sem `prefers-reduced-motion: reduce`.
- Com economia de dados ativa, o desenho fica parado.
- Só uma área se move por página: se capa e contato pedem movimento, o contato fica parado (`resolveBlockEffects`).
- Páginas de Saúde não recebem efeito, mesmo que o bloco peça.
- Fotos da galeria nunca recebem filtro.
- Os efeitos só existem no acabamento novo (`theme.finish: "refined"`). Páginas publicadas antes dele não mudam.

## Referências de acabamento

`ui.devsloka.in/skill` (MIT) e `anti-ai-slop-skills` (sem licença exibida) foram lidas como referência de hierarquia, contraste e contenção. Nada delas foi instalado ou copiado.
