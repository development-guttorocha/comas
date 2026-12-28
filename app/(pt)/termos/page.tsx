import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LEGAL } from "@/components/comas-landing/LegalPage";

export const metadata: Metadata = {
  title: "Termos de uso · izibizi",
  description: "As regras de uso da plataforma izibizi.",
  robots: { index: true, follow: true },
};

export default function TermosPage() {
  return (
    <LegalPage title="Termos de uso" updated={LEGAL.updated}>
      <p>
        Estes termos regem o uso do izibizi, plataforma de criação, organização, agendamento e publicação de conteúdo
        para redes sociais e sites, oferecida por {LEGAL.controller}, CNPJ {LEGAL.document} (“izibizi”, “nós”). Ao usar a
        plataforma, você concorda com estes termos e com a <Link href="/privacidade">Política de privacidade</Link>.
      </p>

      <h2>1. Conta e espaços</h2>
      <ul>
        <li>O acesso é feito por e-mail. Você é responsável por manter o acesso ao seu e-mail seguro.</li>
        <li>
          Cada marca tem um espaço. O dono do espaço convida membros, gerencia chaves e conexões e responde pelo uso do
          espaço pela equipe.
        </li>
        <li>Você precisa ter pelo menos 18 anos ou estar autorizado por um responsável legal.</li>
      </ul>

      <h2>2. Seu conteúdo</h2>
      <ul>
        <li>
          O conteúdo que você cria ou envia continua sendo seu. Você nos dá uma licença limitada para guardar, processar,
          exibir e publicar esse conteúdo só para prestar o serviço que você pediu.
        </li>
        <li>
          Você garante que tem os direitos sobre o que envia (textos, fotos, vídeos, marcas) e que o conteúdo não viola lei
          nem direito de terceiros.
        </li>
        <li>
          Conteúdo gerado com IA pode conter erros. Revise antes de publicar: a decisão de publicar e a responsabilidade
          pelo que vai ao ar são suas.
        </li>
      </ul>

      <h2>3. Integrações</h2>
      <p>
        Ao conectar Google Calendar, Instagram ou serviços de IA, você também fica sujeito aos termos desses serviços. O
        izibizi age só dentro do que você autoriza e você pode desconectar a qualquer momento. Não respondemos por
        mudanças, limites ou indisponibilidade desses serviços, como regras de publicação da Meta.
      </p>

      <h2>4. Uso proibido</h2>
      <ul>
        <li>Publicar conteúdo ilegal, de ódio, de violência, de exploração ou que viole direitos de terceiros;</li>
        <li>Enviar spam ou tentar burlar regras das redes sociais;</li>
        <li>Tentar acessar dados de outros espaços, explorar falhas ou sobrecarregar a plataforma;</li>
        <li>Revender ou copiar a plataforma sem autorização.</li>
      </ul>
      <p>Podemos suspender espaços que descumpram estas regras, avisando quando for possível.</p>

      <h2>5. Planos e pagamento</h2>
      <p>
        O acesso ao izibizi é liberado por pedido, pelo formulário Pedir meu espaço, e a aprovação leva até 5 dias. O primeiro espaço de cada pessoa é gratuito. Do segundo em diante, o espaço é pago e depende de aprovação.
        As opções, os limites e os valores em reais serão informados com clareza antes, e nenhuma
        cobrança será feita sem que você escolha um plano e aceite os termos dele. Pagamentos serão processados por
        terceiros, sem guardar os dados do seu cartão nos nossos servidores.
      </p>
      <p>
        Custos das chaves próprias de IA ou de serviços que você conecta (como OpenAI ou Zernio) são cobrados por esses
        fornecedores, direto na sua conta com eles.
      </p>

      <h2>6. Disponibilidade</h2>
      <p>
        Trabalhamos para manter o serviço no ar, mas ele pode ter interrupções para manutenção ou por falhas de terceiros.
        Recomendamos guardar cópia dos arquivos importantes.
      </p>

      <h2>7. Responsabilidade</h2>
      <p>
        Na medida permitida pela lei, não respondemos por lucros cessantes, perda de seguidores, resultados de campanhas
        ou danos indiretos. Nada nestes termos limita direitos que a lei garante ao consumidor.
      </p>

      <h2>8. Cancelamento</h2>
      <p>
        Você pode encerrar o seu espaço quando quiser, pedindo por <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Os
        dados são apagados conforme a <Link href="/privacidade">Política de privacidade</Link>.
      </p>

      <h2>9. Mudanças</h2>
      <p>
        Podemos atualizar estes termos. Mudanças relevantes são avisadas na plataforma ou por e-mail antes de valer.
      </p>

      <h2>10. Lei e foro</h2>
      <p>
        Estes termos seguem a lei brasileira. Fica eleito o foro da comarca de {LEGAL.city}, ressalvado o direito do
        consumidor de usar o foro do seu domicílio.
      </p>

      <h2>11. Contato</h2>
      <p>
        Dúvidas sobre estes termos: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
      </p>
    </LegalPage>
  );
}
