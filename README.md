# ✦ GameLog 2K ✦

Planilha desktop para organizar os jogos que você está jogando e os que já zerou, com visual anos 2000 / Y2K.
Roda **100% offline**: o app bloqueia qualquer acesso à internet e os dados ficam só no seu PC.

## Instalar

1. Abra a [página da versão mais recente](https://github.com/isaac-diniiz/gamelog-2k/releases/latest).
2. Em **Assets**, baixe o arquivo `GameLog-2K-Setup-….exe` (Windows 64 bits).
3. Rode o instalador. Ele cria atalhos na Área de Trabalho e no Menu Iniciar.

(Como o instalador não tem assinatura digital, o Windows SmartScreen pode avisar: clique em **Mais informações → Executar assim mesmo**.)

## Recursos

- Planilha com células editáveis: Jogo, Plataforma, Gênero, Status, Progresso, Nota, Horas, Início, Fim e Anotações
- Abas: Todos · Jogando · Finalizados · Pausados · Quero jogar · Abandonados
- Ordenação por coluna (clique no cabeçalho), busca, desfazer (até 100 passos)
- Ao marcar um jogo como **Finalizado**, a data de fim e o progresso de 100% são preenchidos sozinhos, e aparece uma comemoração
- 3 skins (Aqua, Bubblegum, Cyber), sons sintetizados e brilhinhos no cursor (dá para desligar os dois)
- Exportar para planilha `.csv` (abre no Excel), backup e importação em `.json`

## Atalhos

| Tecla | Ação |
|---|---|
| Duplo clique / Enter / F2 | editar célula |
| Setas / Tab | navegar |
| Esc | cancelar edição |
| Del | limpar célula |
| 0–5 (coluna Nota) | dar nota |
| 1–5 (coluna Status) | Jogando / Finalizado / Pausado / Quero jogar / Abandonado |
| Ctrl+N | novo jogo |
| Ctrl+Z | desfazer |
| Ctrl+F | buscar |
| Ctrl+Del | excluir jogo |

## Onde ficam os dados

`%APPDATA%\GameLog 2K\games.json` (a versão anterior fica em `games.json.bak`).
O botão **?** no app mostra o caminho e abre a pasta.

## Desenvolvimento

```powershell
npm install
npm start          # roda o app
npm run dist       # gera o instalador em dist\
npm run icon       # gera o ícone de novo (build/icon.png)
```
