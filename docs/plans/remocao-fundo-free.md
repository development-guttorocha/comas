# Recorte local no Estúdio

Na biblioteca de mídia aberta pelo Estúdio, **Remover fundo** abre a ferramenta
em outra aba. Selecione uma foto PNG, JPEG ou WebP de até 10 MB e 6 MP, gere o
recorte, compare e baixe o PNG. A cópia local opcional guarda o último par de
arquivos no IndexedDB desta origem. Apagar a cópia local não apaga downloads.
Para usar a arte no editor, envie o PNG pela biblioteca. O envio normal da
biblioteca é uma ação separada e usa a configuração de armazenamento do Comas.
Restaure a foto na arte escolhendo a original na biblioteca ou enviando-a
novamente. A cópia do navegador não acompanha a conta para outros dispositivos.

## Preparar a distribuição

Os arquivos necessários do motor ONNX, pesos e licenças estão versionados em
`public/background-removal/assets-v1`. Para atualizá-los de forma reproduzível,
execute `node scripts/prepare-background-removal.mjs`. O script prepara apenas
arquivos públicos de software, licencia-os junto ao artefato e confere o SHA-256
do modelo. Ele requer npm, tar e acesso ao registro npm, ao release rembg no
GitHub e ao texto da licença Apache. Para um ambiente de preview com a ferramenta
ativa, o comando de build pode usar `node scripts/prepare-background-removal.mjs && pnpm run build`.
O deploy padrão publica esses assets a partir do repositório; não depende de
downloads do npm ou GitHub durante o build. Se faltar um arquivo, a ferramenta
mostra um erro de indisponibilidade sem descartar a foto selecionada.

O worker carrega o runtime e o modelo da própria origem, só quando acionado.
A foto e o recorte trafegam apenas entre a página e o worker. WASM usa CPU, uma
thread e não exige WebGPU, headers de isolamento entre origens, função de
inferência, créditos, assinatura ou chave. O navegador precisa de Worker,
OffscreenCanvas e createImageBitmap. Há controles de cancelamento e espera máxima.
Para medir latência, registrar separadamente tempo da primeira carga e tempo de
inferência aquecida, por classe de dispositivo e faixa de tamanho, sem nomes,
pixels, URLs da mídia ou outros dados pessoais.

## Alternativas e licenças

- **U²-Net-P**. O código e os pesos distribuídos pelo autor são Apache-2.0,
  conforme sua resposta em [#208](https://github.com/xuebinqin/U-2-Net/issues/208).
  O export ONNX de 4,57 MB vem do [rembg](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py)
  (projeto MIT), e o [espelho documenta o SHA-256 e o contrato](https://huggingface.co/edgetools/u2netp).
  O autor separa os termos do dataset DUTS, que não é redistribuído aqui. Ver
  [licença upstream](https://github.com/xuebinqin/U-2-Net/blob/master/LICENSE)
  e [ONNX Runtime MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE).
  A entrada de 320×320 favorece uso em dispositivos modestos. Cabelos finos,
  objetos parcialmente transparentes e múltiplos sujeitos precisam de teste visual.
- **BiRefNet Lite**. [Código](https://github.com/ZhengPeng7/BiRefNet) e
  [pesos oficiais Lite](https://huggingface.co/ZhengPeng7/BiRefNet_lite) MIT.
  Boa alternativa para medir bordas em resolução maior. Um
  [export web especializado](https://huggingface.co/clevr-tools/birefnet-lite-web)
  documenta variantes de 101–104 MB e mudanças no grafo para caber no navegador.
  A comparação em CPU/GPU deve usar o arquivo e o hash específicos.
- **IS-Net**. O [projeto DIS](https://github.com/xuebinqin/DIS) distingue o
  código Apache-2.0 do dataset. O [pedido sobre uso comercial dos pesos](https://github.com/xuebinqin/DIS/issues/150)
  segue aberto. **InSPyReNet/transparent-background** têm código MIT, mas a
  licença comercial do checkpoint PyTorch específico não ficou estabelecida
  na documentação consultada. Nenhum dos dois é baixado por este fluxo.
  [InSPyReNet](https://github.com/plemeri/InSPyReNet) ·
  [transparent-background](https://github.com/plemeri/transparent-background).
- **API própria OSS**. FastAPI e ONNX Runtime com um worker aquecido podem
  atender dispositivos sem suporte web. Exige infraestrutura: começar por
  benchmark CPU com um job simultâneo, comparar GPU se necessário e estimar
  custo por sucesso como compute + armazenamento + egress divididos pelos jobs
  bem-sucedidos. Mantém as imagens sob controle do Comas. Um modelo com pesos
  abertos e um servidor com código aberto são licenças diferentes.
- **API pública/gratuita**. Uma demo pública pode disponibilizar inferência
  sem pagamento, mas tem a quota, a retenção e a disponibilidade do operador.
  **API comercial com modelo aberto** como o [fal](https://fal.ai/docs/documentation/model-apis/pricing)
  cobra pelo serviço. **GPT Image** tem cobrança por uso e edição generativa
  que pode mudar pixels do assunto. Esses caminhos ficam fora do piloto.

## Evolução no editor

Depois da frente responsiva, reutilizar o worker no inspetor. Para guardar
originais e derivados na conta, usar identificadores estáveis e armazenamento
privado. Aplicar somente ao elemento cujo original ainda corresponde à seleção e
usar o histórico do canvas para desfazer. A seleção atual de arquivos consegue
receber o PNG manualmente, e sua rotina de upload converte raster para WebP.
A avaliação visual deve usar fotos autorizadas, fundos claros e escuros,
cabelos, vidro, produtos, texto impresso e um PNG que já contenha transparência.
