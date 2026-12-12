Documento dedicado: [Melhorias de segurança da API](./Melhorias%20de%20segurança%20da%20API/MELHORIAS_SEGURANCA_API.md) — bots, borda Cloudflare (custo ~R$ 0), header `X-Origin-Verify`, rate limit e migração da API (App Service → Azure Container Apps; frontend permanece no Static Web Apps).  
Versão leiga, passo a passo: [MELHORIAS_SEGURANCA_API_PASSO_A_PASSO.md](./Melhorias%20de%20segurança%20da%20API/MELHORIAS_SEGURANCA_API_PASSO_A_PASSO.md).  
Publicação da API no Container Apps: [ApiAzureContainerApps](../ApiAzureContainerApps/LEVANTAMENTO_FUNCIONAL_TECNICO.md).

3.Substituir senhas temporárias por links ou códigos de uso único:API .NET 10 • Evita exposição de credenciais no histórico.Em vez de enviar uma senha temporária no texto do e-mail (que permanece legível ao abrir o registro no painel do Resend), altere o fluxo da API .NET 10 para enviar um token aleatório de uso único (via link de redefinição ou código OTP) com expiração curta de 10 a 15 minutos, invalidando o token no banco Neon assim que for utilizado [cite: 13]. Dessa forma, mesmo que o log do e-mail seja visualizado posteriormente, o conteúdo já estará expirado e não dará acesso à conta do usuário.Verificação: Um novo disparo de recuperação de acesso envia um link/código que deixa de funcionar imediatamente após o primeiro uso ou após 15 minutos.






------------- NO PROFILE PODER VINCULAR RELACOES PARA VINCULAR RELACAO 


acho que a melhor forma e usuario ter um campo adicionar relacionamento e digitar o login  ou codigo do usuario e geremos um codigo e ai a pessao ao adicionar a relacoa informa o codigo (token) e a outra pessoa recebe um pedido de relacao ai vincula em uma tabela separada de relacionamentos entao ambas pessoas podem ter varios relacionamentos no modo free so permite 3 relacoes e no modo pago pro ilimitado 