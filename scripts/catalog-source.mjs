// Lista-fonte do catálogo global de ingredientes, por categoria: [nome, unidade padrão].
// As categorias são as seções da despensa, nesta ordem (ver src/lib/categories.ts).

/**
 * Renomeações: nome antigo → nome novo. O ingrediente mantém o ID (receitas que
 * já o usam passam a mostrar o nome novo). Pode ficar aqui depois de aplicada:
 * nomes antigos que não existem mais são ignorados.
 */
export const renames = {
  'Páprica': 'Páprica doce',
  'Tortilha': 'Tortilha de trigo (Rap10)',
};

export default {
  // Hortifruti: legumes, verduras, frutas, cogumelos e ervas frescas
  produce: [
    ['Tomate', 'unidade'], ['Cebola', 'unidade'], ['Alho', 'dente'], ['Batata', 'unidade'], ['Batata-doce', 'unidade'],
    ['Mandioca', 'g'], ['Cenoura', 'unidade'], ['Abobrinha', 'unidade'], ['Abóbora', 'g'], ['Berinjela', 'unidade'],
    ['Pimentão', 'unidade'], ['Brócolis', 'unidade'], ['Couve-flor', 'unidade'], ['Couve', 'maço'], ['Alface', 'unidade'],
    ['Espinafre', 'maço'], ['Repolho', 'unidade'], ['Pepino', 'unidade'], ['Chuchu', 'unidade'],
    ['Cheiro-verde', 'maço'], ['Salsinha', 'maço'], ['Cebolinha', 'maço'], ['Coentro', 'maço'],
    ['Manjericão', 'maço'], ['Limão', 'unidade'], ['Laranja', 'unidade'], ['Banana', 'unidade'], ['Maçã', 'unidade'],
    ['Cogumelo', 'g'],
    ['Tomate-cereja', 'g'], ['Cebola roxa', 'unidade'], ['Alho-poró', 'unidade'], ['Gengibre', 'g'],
    ['Pimenta dedo-de-moça', 'unidade'], ['Beterraba', 'unidade'], ['Mandioquinha', 'g'], ['Inhame', 'g'],
    ['Vagem', 'g'], ['Quiabo', 'g'], ['Rúcula', 'maço'], ['Agrião', 'maço'], ['Hortelã', 'maço'], ['Alecrim', 'maço'],
    ['Tomilho', 'maço'], ['Shimeji', 'g'], ['Limão-siciliano', 'unidade'], ['Abacate', 'unidade'],
    ['Abacaxi', 'unidade'], ['Manga', 'unidade'], ['Mamão', 'unidade'], ['Maracujá', 'unidade'], ['Morango', 'g'],
    ['Uva', 'g'],
    ['Champignon', 'g'], ['Champignon paris', 'g'], ['Shitake', 'g'], ['Cogumelo portobello', 'g'],
    ['Echalota', 'unidade'], ['Aspargo', 'g'], ['Rabanete', 'unidade'], ['Couve-de-bruxelas', 'g'], ['Funcho', 'unidade'],
    ['Acelga', 'maço'], ['Repolho roxo', 'unidade'], ['Capim-limão', 'maço'], ['Salsão', 'maço'], ['Couve kale', 'maço'],
    ['Escarola', 'maço'], ['Alcachofra', 'unidade'], ['Nabo', 'unidade'], ['Jiló', 'unidade'], ['Maxixe', 'g'],
    ['Broto de feijão', 'g'], ['Ervilha torta', 'g'], ['Espiga de milho', 'unidade'],
    ['Alga nori', 'unidade'], ['Alga wakame', 'g'], ['Alga kombu', 'g'],
    ['Pêssego', 'unidade'], ['Figo', 'unidade'], ['Kiwi', 'unidade'], ['Pera', 'unidade'], ['Melancia', 'unidade'],
    ['Melão', 'unidade'], ['Goiaba', 'unidade'], ['Mirtilo', 'g'], ['Framboesa', 'g'], ['Amora', 'g'],
    ['Romã', 'unidade'], ['Caqui', 'unidade'], ['Ameixa', 'unidade'], ['Tangerina', 'unidade'], ['Polpa de açaí', 'g'],
    ['Coco seco', 'unidade'],
    ['Sálvia', 'maço'], ['Endro', 'maço'], ['Pimenta-de-cheiro', 'unidade'], ['Pimenta-malagueta', 'unidade'],
    ['Pimenta jalapeño', 'unidade'],
  ],

  // Carnes, aves, peixes, frutos do mar, frios e ovos (e proteínas vegetais)
  proteins: [
    ['Carne moída', 'g'], ['Patinho', 'g'], ['Acém', 'g'], ['Alcatra', 'g'], ['Costela bovina', 'g'],
    ['Peito de frango', 'g'], ['Coxa e sobrecoxa de frango', 'g'], ['Carne suína', 'g'], ['Linguiça calabresa', 'g'],
    ['Linguiça toscana', 'g'], ['Bacon', 'g'], ['Presunto', 'g'], ['Peixe (filé)', 'g'], ['Atum em lata', 'lata'],
    ['Sardinha em lata', 'lata'], ['Camarão', 'g'], ['Ovos', 'unidade'],
    ['Picanha', 'g'], ['Filé mignon', 'g'], ['Contrafilé', 'g'], ['Maminha', 'g'], ['Fraldinha', 'g'], ['Cupim', 'g'],
    ['Músculo', 'g'], ['Coxão mole', 'g'], ['Coxão duro', 'g'], ['Lagarto', 'g'], ['Carne seca', 'g'],
    ['Fígado bovino', 'g'], ['Frango inteiro', 'unidade'], ['Asa de frango', 'g'], ['Coração de frango', 'g'],
    ['Lombo suíno', 'g'], ['Bisteca suína', 'g'], ['Costela suína', 'g'], ['Pernil suíno', 'g'], ['Paio', 'g'],
    ['Salsicha', 'unidade'], ['Peito de peru', 'g'], ['Salame', 'g'], ['Salmão', 'g'], ['Tilápia', 'g'],
    ['Bacalhau', 'g'], ['Lula', 'g'],
    ['Robalo', 'g'], ['Truta', 'g'], ['Pescada', 'g'], ['Merluza', 'g'], ['Cação', 'g'], ['Linguado', 'g'],
    ['Atum fresco', 'g'], ['Polvo', 'g'], ['Mexilhão', 'g'], ['Vieira', 'g'], ['Carne de siri', 'g'],
    ['Camarão seco', 'g'], ['Kani', 'g'],
    ['Wagyu', 'g'], ['Cordeiro', 'g'], ['Pato', 'g'], ['Codorna', 'unidade'], ['Ovos de codorna', 'unidade'],
    ['Rabada', 'g'], ['Ossobuco', 'g'], ['Língua bovina', 'g'], ['Linguiça de frango', 'g'], ['Copa', 'g'],
    ['Pancetta', 'g'], ['Presunto cru', 'g'], ['Mortadela', 'g'], ['Pintado', 'g'], ['Tambaqui', 'g'],
    ['Pirarucu', 'g'], ['Sardinha fresca', 'g'], ['Aliche', 'g'], ['Ostra', 'unidade'], ['Lagosta', 'g'],
    ['Tofu', 'g'], ['Proteína de soja texturizada', 'g'],
  ],

  // Grãos, massas, farinhas e pães
  grains: [
    ['Arroz', 'g'], ['Arroz integral', 'g'], ['Feijão carioca', 'g'], ['Feijão preto', 'g'], ['Lentilha', 'g'],
    ['Grão-de-bico', 'g'], ['Macarrão', 'g'], ['Massa de lasanha', 'pacote'], ['Farinha de trigo', 'g'],
    ['Farinha de mandioca', 'g'], ['Farinha de rosca', 'g'], ['Fubá', 'g'], ['Aveia', 'g'], ['Amido de milho', 'g'],
    ['Polvilho', 'g'], ['Pão de forma', 'pacote'], ['Pão francês', 'unidade'], ['Tapioca', 'g'],
    ['Arroz arbóreo', 'g'], ['Feijão branco', 'g'], ['Quinoa', 'g'], ['Flocão de milho', 'g'],
    ['Farinha de trigo integral', 'g'], ['Massa de pastel', 'pacote'], ['Pão de hambúrguer', 'unidade'],
    ['Pão sírio', 'unidade'],
    ['Farinha panko', 'g'], ['Cuscuz marroquino', 'g'],
    ['Arroz japonês', 'g'], ['Arroz basmati', 'g'], ['Arroz parboilizado', 'g'], ['Arroz negro', 'g'],
    ['Feijão-fradinho', 'g'], ['Feijão vermelho', 'g'], ['Lentilha vermelha', 'g'], ['Trigo para quibe', 'g'],
    ['Cevadinha', 'g'], ['Milho para pipoca', 'g'], ['Farinha de arroz', 'g'], ['Farinha de amêndoas', 'g'],
    ['Farinha de milho', 'g'], ['Fécula de batata', 'g'], ['Massa folhada', 'pacote'], ['Massa filo', 'pacote'],
    ['Espaguete', 'g'], ['Penne', 'g'], ['Nhoque', 'g'], ['Macarrão de arroz', 'g'], ['Macarrão para yakissoba', 'g'],
    ['Tortilha de trigo (Rap10)', 'unidade'], ['Tortilha de milho', 'unidade'], ['Pão italiano', 'unidade'],
  ],

  // Laticínios, leites vegetais e cremes
  dairy: [
    ['Leite', 'ml'], ['Mussarela', 'g'], ['Queijo parmesão', 'g'], ['Requeijão', 'g'], ['Creme de leite', 'caixa'],
    ['Leite condensado', 'lata'], ['Manteiga', 'g'], ['Margarina', 'g'], ['Iogurte natural', 'g'], ['Cream cheese', 'g'],
    ['Queijo prato', 'g'], ['Queijo minas', 'g'], ['Queijo coalho', 'g'], ['Provolone', 'g'], ['Gorgonzola', 'g'],
    ['Ricota', 'g'], ['Creme de leite fresco', 'ml'], ['Leite em pó', 'g'], ['Leite de coco', 'ml'],
    ['Mascarpone', 'g'], ['Queijo brie', 'g'], ['Queijo gruyère', 'g'], ['Queijo de cabra', 'g'], ['Burrata', 'unidade'],
    ['Iogurte grego', 'g'], ['Manteiga ghee', 'g'],
    ['Queijo cheddar', 'g'], ['Queijo feta', 'g'], ['Queijo pecorino', 'g'], ['Queijo emmental', 'g'],
    ['Queijo canastra', 'g'], ['Queijo cottage', 'g'], ['Mussarela de búfala', 'g'], ['Nata', 'g'],
    ['Coalhada seca', 'g'], ['Creme azedo', 'g'], ['Leite de amêndoas', 'ml'], ['Leite de aveia', 'ml'],
    ['Creme de coco', 'ml'],
  ],

  // Óleos, molhos, vinagres e conservas
  sauces: [
    ['Molho de tomate', 'ml'], ['Extrato de tomate', 'g'], ['Azeite', 'ml'], ['Vinagre', 'ml'],
    ['Shoyu', 'ml'], ['Maionese', 'g'], ['Mostarda', 'g'], ['Ketchup', 'g'],
    ['Tomate pelado', 'lata'], ['Molho inglês', 'ml'], ['Molho de pimenta', 'ml'], ['Molho barbecue', 'g'],
    ['Vinagre balsâmico', 'ml'], ['Azeite de dendê', 'ml'], ['Alcaparra', 'g'],
    ['Mostarda dijon', 'g'], ['Molho de ostra', 'ml'], ['Óleo de gergelim', 'ml'], ['Missô', 'g'], ['Mirin', 'ml'],
    ['Molho teriyaki', 'ml'], ['Tahine', 'g'], ['Vinagre de maçã', 'ml'], ['Vinagre de arroz', 'ml'],
    ['Wasabi', 'g'], ['Raiz-forte', 'g'], ['Gochujang', 'g'], ['Molho de peixe', 'ml'],
    ['Sriracha', 'ml'], ['Molho hoisin', 'ml'], ['Pasta de curry', 'g'], ['Harissa', 'g'],
    ['Vinagre de vinho tinto', 'ml'], ['Vinagre de vinho branco', 'ml'], ['Óleo de coco', 'ml'], ['Banha de porco', 'g'],
    ['Milho verde', 'lata'], ['Ervilha', 'lata'], ['Azeitona', 'g'], ['Palmito', 'g'], ['Picles', 'g'],
    ['Tomate seco', 'g'], ['Pimenta-biquinho', 'g'],
  ],

  // Açúcares, chocolates, fermentos e o que vai em doces e bolos
  sweets: [
    ['Açúcar mascavo', 'g'], ['Açúcar de confeiteiro', 'g'], ['Açúcar demerara', 'g'], ['Mel', 'g'],
    ['Fermento em pó', 'g'], ['Fermento biológico', 'g'], ['Bicarbonato de sódio', 'g'], ['Chocolate em pó', 'g'],
    ['Cacau em pó', 'g'], ['Chocolate meio amargo', 'g'], ['Chocolate branco', 'g'], ['Chocolate ao leite', 'g'],
    ['Chocolate granulado', 'g'], ['Gotas de chocolate', 'g'], ['Essência de baunilha', 'ml'], ['Fava de baunilha', 'unidade'],
    ['Doce de leite', 'g'], ['Gelatina sem sabor', 'g'], ['Glucose de milho', 'g'], ['Melado de cana', 'g'], ['Rapadura', 'g'],
    ['Creme de avelã', 'g'], ['Geleia', 'g'], ['Cremor tártaro', 'g'], ['Ágar-ágar', 'g'], ['Corante alimentício', 'ml'],
    ['Biscoito champanhe', 'g'], ['Biscoito de maisena', 'g'], ['Frutas cristalizadas', 'g'], ['Coco ralado', 'g'],
  ],

  // Castanhas, sementes e frutas secas
  nuts: [
    ['Castanha-de-caju', 'g'], ['Castanha-do-pará', 'g'], ['Amendoim', 'g'], ['Nozes', 'g'], ['Pistache', 'g'],
    ['Amêndoas', 'g'], ['Avelã', 'g'], ['Macadâmia', 'g'], ['Noz-pecã', 'g'], ['Pasta de amendoim', 'g'],
    ['Semente de girassol', 'g'], ['Semente de abóbora', 'g'], ['Chia', 'g'], ['Linhaça', 'g'], ['Gergelim', 'g'],
    ['Uva-passa', 'g'], ['Damasco seco', 'g'], ['Figo seco', 'g'], ['Tâmara', 'g'], ['Ameixa seca', 'g'],
    ['Cranberry desidratado', 'g'],
    ['Pinoli', 'g'],
  ],

  // Temperos secos, especiarias, sais e caldos
  spices: [
    ['Pimenta-do-reino', 'g'], ['Orégano', 'g'], ['Páprica doce', 'g'],
    ['Páprica defumada', 'g'], ['Páprica picante', 'g'], ['Cominho', 'g'],
    ['Louro', 'unidade'], ['Colorau', 'g'], ['Caldo de galinha', 'unidade'], ['Caldo de carne', 'unidade'],
    ['Caldo de legumes', 'unidade'], ['Sal grosso', 'g'], ['Pimenta calabresa', 'g'],
    ['Noz-moscada', 'g'], ['Canela', 'g'], ['Cravo-da-índia', 'g'], ['Curry', 'g'], ['Cúrcuma', 'g'],
    ['Ervas finas', 'g'],
    ['Pimenta-da-jamaica', 'g'], ['Pimenta-caiena', 'g'], ['Pimenta-do-reino branca', 'g'],
    ['Pimenta-rosa', 'g'], ['Pimenta-síria', 'g'], ['Alho em pó', 'g'], ['Cebola em pó', 'g'], ['Gengibre em pó', 'g'],
    ['Canela em pau', 'unidade'], ['Erva-doce', 'g'], ['Cardamomo', 'g'], ['Anis-estrelado', 'unidade'],
    ['Coentro em grão', 'g'], ['Mostarda em grão', 'g'], ['Manjerona', 'g'],
    ['Estragão', 'g'], ['Ervas de Provence', 'g'], ['Garam masala', 'g'], ['Chimichurri', 'g'], ['Lemon pepper', 'g'],
    ['Tempero baiano', 'g'], ['Sal rosa', 'g'],
    ['Zaatar', 'g'], ['Zimbro', 'g'], ['Sumac', 'g'], ['Açafrão (pistilos)', 'g'], ['Cumaru', 'g'],
  ],

  // Bebidas (para beber ou cozinhar)
  drinks: [
    ['Café', 'g'], ['Vinho tinto', 'ml'], ['Vinho branco', 'ml'], ['Vinho do Porto', 'ml'], ['Cerveja', 'ml'],
    ['Saquê', 'ml'], ['Cachaça', 'ml'], ['Conhaque', 'ml'], ['Rum', 'ml'],
  ],

  // Outros
  other: [
    ['Batata palha', 'g'],
  ],

  // Básico: o que quase toda casa tem sempre
  basics: [
    ['Água', 'ml'], ['Água quente', 'ml'], ['Sal', 'g'], ['Açúcar', 'g'], ['Óleo', 'ml'],
  ],
};
