import type { Metadata } from "next";
import LegalPage, { LEGAL } from "@/components/comas-landing/LegalPage";

export const metadata: Metadata = {
  title: "Política de privacidade · izibizi",
  description: "Como o izibizi coleta, usa, guarda e protege dados pessoais, incluindo dados do Google Calendar e do Instagram.",
  robots: { index: true, follow: true },
};

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de privacidade" updated={LEGAL.updated}>
      <p>
        Esta política explica como o izibizi (“izibizi”, “nós”) trata dados pessoais de quem usa a plataforma e de
        quem visita os sites publicados nela. Ela segue a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).
      </p>

      <h2>1. Quem é o controlador</h2>
      <p>
        O controlador dos dados é {LEGAL.controller}, inscrita no CNPJ {LEGAL.document}, com endereço em {LEGAL.address}.
        Para qualquer assunto sobre privacidade, escreva para <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
      </p>

      <h2>2. Quais dados tratamos</h2>
      <h3>Pedido de espaço</h3>
      <ul>
        <li>
          Nome, e-mail, telefone, CPF ou CNPJ, o endereço de espaço que você escolhe, as redes sociais que você informar
          (Instagram ou TikTok, e se quiser YouTube, X, LinkedIn e site) e, se informar, o endereço postal. Usamos esses dados para analisar o pedido, criar o espaço e falar com você sobre ele. Eles
          chegam à nossa equipe por e-mail, enviado pela Resend. Nome, e-mail, telefone, redes e o endereço de espaço também ficam na fila de pedidos do izibizi; o CPF ou CNPJ e o endereço postal, só no e-mail.
        </li>
      </ul>
      <h3>Conta e espaço</h3>
      <ul>
        <li>E-mail usado para entrar e o espaço (marca) de que você é membro ou dono.</li>
        <li>Identidade da marca que você cadastra: nome, @, cores, fontes, logo e a persona usada pela IA.</li>
      </ul>
      <h3>Conteúdo</h3>
      <ul>
        <li>Posts, legendas, roteiros, documentos, fotos, vídeos e páginas de site que você cria ou envia.</li>
        <li>Ideias e textos que você manda para a criação com IA.</li>
      </ul>
      <h3>Integrações que você conecta</h3>
      <ul>
        <li>
          <strong>Google Calendar:</strong> a lista das suas agendas e os eventos da agenda que você escolher (detalhes na
          seção 4).
        </li>
        <li>
          <strong>Instagram:</strong> identificação da conta conectada e os dados necessários para publicar e agendar os
          seus posts (detalhes na seção 5).
        </li>
        <li>
          <strong>Chaves de serviços de IA</strong> que o dono do espaço cadastra, guardadas de forma restrita ao espaço.
        </li>
      </ul>
      <h3>Uso técnico</h3>
      <ul>
        <li>Cookie de sessão para manter você conectado, registros técnicos de acesso e de erro.</li>
      </ul>

      <h2>3. Para que usamos os dados</h2>
      <ul>
        <li>Prestar o serviço: criar, editar, guardar, agendar e publicar o seu conteúdo e o seu site.</li>
        <li>Gerar textos e imagens com IA a partir do que você pede, usando a identidade da sua marca.</li>
        <li>Manter a segurança da conta, separar os dados de cada espaço e corrigir erros.</li>
        <li>Falar com você sobre a conta e sobre o serviço.</li>
      </ul>
      <p>
        As bases legais são a execução do contrato com você (art. 7º, V da LGPD), o legítimo interesse em manter o serviço
        seguro e funcionando (art. 7º, IX) e, para as integrações, o seu consentimento ao conectá-las (art. 7º, I), que
        pode ser retirado a qualquer momento.
      </p>
      <p>Não vendemos dados pessoais e não usamos o seu conteúdo para publicidade.</p>

      <h2>4. Dados do Google (Google Calendar)</h2>
      <p>
        Quando você conecta o Google Calendar, pedimos só estes acessos: ver a lista das suas agendas
        (calendar.calendarlist.readonly) e ver e editar eventos (calendar.events). Usamos esses acessos para:
      </p>
      <ul>
        <li>mostrar as agendas em que você pode escrever, para você escolher uma;</li>
        <li>criar, atualizar e apagar na agenda escolhida os eventos dos posts que você agenda no izibizi;</li>
        <li>mostrar no calendário do izibizi os eventos dessa agenda no período que você está vendo.</li>
      </ul>
      <p>
        Guardamos apenas o token de atualização, criptografado, o e-mail da conta Google e a agenda escolhida. Os eventos
        são lidos na hora em que você abre o calendário e não ficam guardados por nós. Dados do Google não são usados para
        treinar modelos de IA, não são usados para publicidade, não são vendidos e não são compartilhados com terceiros,
        exceto quando necessário para prestar o serviço, por exigência legal ou com o seu consentimento.
      </p>
      <p>
        O uso e a transferência para qualquer outro aplicativo de informações recebidas das APIs do Google seguem a{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noreferrer" target="_blank">
          Política de Dados do Usuário dos Serviços de API do Google
        </a>
        , incluindo os requisitos de Uso Limitado.
      </p>
      <p>
        Você pode desconectar o Google Calendar a qualquer momento no izibizi ou em{" "}
        <a href="https://myaccount.google.com/permissions" rel="noreferrer" target="_blank">
          myaccount.google.com/permissions
        </a>
        . Ao desconectar, apagamos o token guardado.
      </p>

      <h2>5. Dados do Instagram</h2>
      <p>
        A publicação e o agendamento no Instagram passam pela Zernio, serviço de integração com as redes sociais que atua
        como nosso operador. Ao conectar a sua conta, você autoriza a Zernio, pelo fluxo de autorização da Meta, a publicar
        em seu nome os posts que você agenda. Não temos acesso à sua senha. Guardamos apenas a identificação da conta
        conectada e o estado das publicações. Você pode desconectar a conta a qualquer momento.
      </p>

      <h2>6. Com quem compartilhamos</h2>
      <p>Compartilhamos dados só com operadores que precisamos para prestar o serviço, e só o necessário:</p>
      <ul>
        <li>Hospedagem e infraestrutura (Vercel);</li>
        <li>Banco de dados e armazenamento de arquivos (Supabase);</li>
        <li>Envio de e-mails de acesso (Resend);</li>
        <li>Provedores de IA usados para gerar texto e imagem (como OpenAI, Anthropic e Google Gemini), que recebem o que você pede para criar;</li>
        <li>Integrações que você conecta (Google e Zernio).</li>
      </ul>
      <p>Alguns desses operadores ficam fora do Brasil. Nesses casos a transferência segue o art. 33 da LGPD.</p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>
        Guardamos os dados enquanto a conta ou o espaço estiver ativo. Se você pedir a exclusão, apagamos o conteúdo e os
        dados da conta em até 30 dias, exceto o que a lei nos obrigar a guardar por mais tempo.
      </p>

      <h2>8. Segurança</h2>
      <p>
        Usamos conexão criptografada, separação dos dados por espaço, tokens de integração criptografados e acesso
        restrito às chaves e conexões, que só o dono do espaço gerencia.
      </p>

      <h2>9. Seus direitos</h2>
      <p>
        Você pode pedir confirmação do tratamento, acesso, correção, portabilidade, anonimização ou exclusão dos seus
        dados, informação sobre compartilhamento e a revogação do consentimento. Basta escrever para{" "}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Você também pode reclamar à Autoridade Nacional de Proteção de
        Dados (ANPD).
      </p>

      <h2>10. Sites publicados no izibizi</h2>
      <p>
        Cada espaço é responsável pelo conteúdo do próprio site e pelos dados que coletar dos visitantes dele. Quando
        hospedamos esses sites, atuamos como operador em nome do dono do espaço.
      </p>

      <h2>11. Mudanças nesta política</h2>
      <p>
        Podemos atualizar esta política. Quando a mudança for relevante, avisamos dentro da plataforma ou por e-mail, e a
        data no topo desta página muda.
      </p>
    </LegalPage>
  );
}
