-- Gerado por scripts/build-catalog.mjs — não edite à mão.

-- Categorias (seções da despensa).
update public.ingredients set category = 'produce' where id in (
  'd8346732-142a-4d4f-a795-cfb13de5a224', -- Tomate
  '12064aac-0060-427a-9409-9f129188b744', -- Cebola
  'd25bcb49-c6ce-4978-8a5c-65a940a6caea', -- Alho
  '9bcf4438-8b2f-4ecd-b396-a36bf38c6e39', -- Batata
  '57bf4a08-95f7-4a10-bca7-475fba89f498', -- Batata-doce
  'b627a762-5b92-401f-8082-e00ec0093c97', -- Mandioca
  '0a745555-5150-48fa-8f3b-955023c94fb1', -- Cenoura
  '95c41e87-62ed-4b0b-877e-fb04e3895532', -- Abobrinha
  'bb37b4b1-6d6b-4466-9e1c-488c3c19e5d7', -- Abóbora
  'cdd739d6-596d-4cd3-873d-ab9081275198', -- Berinjela
  'b36eb872-af52-4b5e-9d2a-5a0541982a7a', -- Pimentão
  '02dc2673-0f6a-4199-825a-add7a75d41ee', -- Brócolis
  'c74ddb44-5bfe-4ca1-9575-94df9ef061b5', -- Couve-flor
  'd9132a2d-a0d0-4de7-84b9-dec2a31dd746', -- Couve
  '5d1e81a1-6fbe-4fe6-bf14-653d15b138e8', -- Alface
  'd512fd9c-e297-4212-a1eb-2e9ecce43e6d', -- Espinafre
  '09c0528e-2756-4774-bdde-6a7d4c67ba43', -- Repolho
  '4e5aca07-2caf-4356-82b7-069bfb43fa2d', -- Pepino
  'b4623c20-0b70-4307-a20a-6bcbb41d7709', -- Chuchu
  '2cc6d10a-a902-42ba-9793-e0cfc0a54cbb', -- Cheiro-verde
  '39bf6f83-93f1-406a-9513-9147311756bf', -- Salsinha
  'dbbae0f1-c41d-44a5-a55c-c247ddc3880f', -- Cebolinha
  '38fe8250-4fc8-4719-9d5e-75d4967a2ac3', -- Coentro
  '804e2eaf-371d-4ae0-a976-0509b647104e', -- Manjericão
  '73e00ce0-0b2b-474c-b2bf-4a3a77371409', -- Limão
  '96c0b8b4-457a-42bc-95dc-ebd52f310be2', -- Laranja
  '0138e52a-7455-4908-9319-d95bb6052e5a', -- Banana
  '3317a761-7b9b-49fa-b1fc-ca575fe54439', -- Maçã
  'affebbf7-addf-4e6f-99dc-52fbb9fc4253', -- Cogumelo
  '2e61f2db-e280-47b7-a503-2c972014c57f', -- Tomate-cereja
  '1ef724ea-c019-45d3-bd8b-6d895be7d905', -- Cebola roxa
  'bd777009-d355-49ac-973f-e25efe4adeed', -- Alho-poró
  'a0821d9f-bdb2-4f82-9ebc-4a3d7743a8ff', -- Gengibre
  'c8b7fe59-f87c-48e3-a730-7fa27570e211', -- Pimenta dedo-de-moça
  'aad455d3-0d3d-4b0f-bf67-7ea8959c3e7d', -- Beterraba
  'd2b8be7f-bd7f-4b34-8dc1-1c3cea4af691', -- Mandioquinha
  '3c26feb7-febd-4cac-a686-14a671aaf167', -- Inhame
  '4eb8ea93-b4bb-4f41-8bf2-4a74c85daac5', -- Vagem
  '48aa7c60-1e05-4e85-9482-e9369ae4c80a', -- Quiabo
  '4c3a64c3-de43-4d79-adb4-dc3a755e3a65', -- Rúcula
  '856b1253-22a8-4da3-8c79-229dc19bde57', -- Agrião
  '86d91203-a167-4198-abfa-05fe4e14b27f', -- Hortelã
  'ffc1f458-4f2e-4a1d-a6d4-274f2bb5c3e3', -- Alecrim
  'dcf17081-b224-43ac-aef4-abaf2e8df52b', -- Tomilho
  'dfc7a0ce-1c8b-4efe-90f7-d04e7af132f7', -- Shimeji
  'f8cc34f3-28ac-4644-bbaf-9d049078612b', -- Limão-siciliano
  '1b51a433-25ff-49ad-8a50-5d444e765636', -- Abacate
  '894920b9-ff65-415e-85d1-db1e23113774', -- Abacaxi
  '1d205d6c-1e19-479f-8cb7-425a6fb02c89', -- Manga
  '1d2ca4d6-39e0-4ce0-8746-59ad1f734761', -- Mamão
  '9ff07f8d-fbb2-4f95-b6fc-11e719b2991b', -- Maracujá
  'e9a0c5a0-4811-4f7d-87b2-d6c025df13b9', -- Morango
  '0b716f5f-1a0c-49c0-b05b-35cc248129d0', -- Uva
  'cdbc2970-aa17-4465-8280-9e151ee781ed', -- Champignon
  '8dcde01a-775f-4bcb-b528-c44866b94c20', -- Champignon paris
  '9a0800bf-2438-4e0e-8d30-cd573071f0c8', -- Shitake
  '060359a1-8d11-4213-9d45-b57549c427c1', -- Cogumelo portobello
  '9b6e59c7-c5ea-4127-b353-e962ece5e83f', -- Echalota
  '8dcf4677-458b-4c9b-8149-ebffdf702303', -- Aspargo
  '1bfc9e62-ec3f-4f73-a50e-5318c27c56f0', -- Rabanete
  'edb9225a-47d3-492f-b40a-0c111753e1a6', -- Couve-de-bruxelas
  'b7eef66c-c510-44a7-b6f6-1dde1b08d424', -- Funcho
  'd55bbae9-d730-4dda-b8a2-fb50111a8b1e', -- Acelga
  '505f3634-c74f-49cd-86bc-fec4b6d4e092', -- Repolho roxo
  'c24b891c-b56f-44a7-bbe4-bf7f91a59baf', -- Capim-limão
  '951ff47a-a0cf-4b0f-bd7b-ecf23f726802', -- Salsão
  'f4cb16af-4e5b-4a1e-8d83-ff706f28838c', -- Couve kale
  '795ef016-0c91-4bfa-8252-d6884bfbe84e', -- Escarola
  '04ee258b-1f04-4330-8b75-a47dbae060a8', -- Alcachofra
  '8660d5c8-7beb-452e-9eeb-733598c04b80', -- Nabo
  '65913f10-0240-4be9-bdcf-8a24aefe5ae2', -- Jiló
  '041b3d67-158f-4739-ad16-aa0d437894b6', -- Maxixe
  '9146d55e-bc41-4b09-a33b-c722d396f47f', -- Broto de feijão
  'f07a6328-a48a-4078-9956-db9a924c3965', -- Ervilha torta
  'bcaabee9-e784-4057-993a-96c84b88b306', -- Espiga de milho
  'c54642e5-4099-42d2-816b-66b37f0a86f7', -- Alga nori
  '15825758-9286-4cdd-83d3-4ab52ed216ba', -- Alga wakame
  'e751e054-9a4c-43b4-9e05-fbc8d2b10ca7', -- Alga kombu
  '6bce1cea-8449-41b8-be46-7696039d0f96', -- Pêssego
  'e2d9414d-37be-429e-abfe-bfcbbd416cd8', -- Figo
  '7766bfae-d3e2-4ecb-9dd3-7e4937fd747e', -- Kiwi
  'f07a8993-dfe3-43d6-8395-8dd9c657dbf6', -- Pera
  '27ed2e4a-0761-4dec-8040-3def6878296b', -- Melancia
  'ddbed0bb-a081-4d9e-b4ec-a1197f3bc7d7', -- Melão
  'e93cd0f3-ea57-49ae-b702-a47b41e6f2c2', -- Goiaba
  '027dc6b8-7f23-4d37-8ccf-eaf0c59b5d87', -- Mirtilo
  '358c7192-b476-488c-b52a-5dad51ef5045', -- Framboesa
  'f101dc8b-b591-4f3d-900f-c3081ace9f6c', -- Amora
  '10820024-33f8-4772-8d32-210dc255f420', -- Romã
  'b0b20975-19da-4ef1-8d2c-7ed14dc5fd1b', -- Caqui
  'eaa9f6be-a5f2-4b50-948a-94b58a292041', -- Ameixa
  '1cde2966-b1d9-402f-ba92-d72c3bb9b935', -- Tangerina
  'b66e10c9-3f0c-46fe-ab7b-b077d0d863bd', -- Polpa de açaí
  '3fc6e754-31a9-40ae-a390-546fb5153f06', -- Coco seco
  '3ceb00c6-a2b7-44fa-b538-993c693eacfe', -- Sálvia
  '88f686d6-2703-4e7e-aa51-5f27272cce37', -- Endro
  '36ca1994-4cb0-4994-b0f1-ef2e4537eb6d', -- Pimenta-de-cheiro
  'f3b2f428-05af-4ec2-aeb5-da874cdc6b10', -- Pimenta-malagueta
  'c7ae5fe7-d62b-412b-ae3b-0c9da2b0cb9d'  -- Pimenta jalapeño
);
update public.ingredients set category = 'proteins' where id in (
  '9c45ccfb-d02f-4309-877c-3a9b097baca6', -- Carne moída
  'e05b1429-1365-488f-9461-d281fd4e2a1c', -- Patinho
  'd39dd82a-26ca-4535-9d9f-232d98c6ab59', -- Acém
  'a608930d-93df-4b56-ac77-84e6b54bfe7c', -- Alcatra
  '64e5943c-8e78-4e93-92f0-e959da19729e', -- Costela bovina
  'eed914f8-c702-43fa-a779-92d174c9d279', -- Peito de frango
  '6d1a4122-b2a0-4d59-b51a-d64c5cff0154', -- Coxa e sobrecoxa de frango
  'b02f20b5-2cb4-4074-9764-df4ce21de3c4', -- Carne suína
  '854cdf92-3ace-4da5-9256-14fe7d168af4', -- Linguiça calabresa
  '8bdebc2b-2e8f-4954-8977-85860943580f', -- Linguiça toscana
  '16c53135-09b9-45ab-841e-380ae1f4ae3d', -- Bacon
  '6d36a8bb-da9d-44d1-b95a-4d01eb86e1e1', -- Presunto
  '6d203aec-ea60-4dab-a4aa-d243ac331cf1', -- Peixe (filé)
  '730c9c70-1d37-413e-8dbd-77b51e6ea9d6', -- Atum em lata
  'e08cb8e4-6e2b-402d-b051-7764ff9b4176', -- Sardinha em lata
  '17ded6db-802a-4231-8861-2e571fe475c3', -- Camarão
  '822212ee-9ccf-4728-9968-06f51efc4312', -- Ovos
  '973ff36a-a2af-4510-8816-48101171deea', -- Picanha
  'eb700f15-bf75-497d-912a-e45d7726e410', -- Filé mignon
  '3d982b68-42bf-41e0-b2c2-1e278964ddbf', -- Contrafilé
  '7b338575-6fbf-4ad6-8aab-1e3b3909bfb6', -- Maminha
  '73f83407-4059-4114-a73a-37e779b676bf', -- Fraldinha
  'a8d6b3c2-4706-485a-afe9-bdfc77172e94', -- Cupim
  '52ee9937-3b8b-471c-83b9-f4283662ef05', -- Músculo
  'a0d8272b-ee68-4608-853c-31c82d8e34bc', -- Coxão mole
  '5020a46b-62ef-4972-b482-4c61e1fcb1e7', -- Coxão duro
  '3fd7f098-6241-4433-8c69-df2fc46ece11', -- Lagarto
  '9b45b4bd-6634-483f-993d-53ee71fc802c', -- Carne seca
  '90189536-cbc4-436d-a3b4-b6b4c02b3e1e', -- Fígado bovino
  'ce1e75df-e4a3-4b59-93d0-3a1e23b3812f', -- Frango inteiro
  'fab8139b-03bc-48bd-a018-8493f8fd3341', -- Asa de frango
  '06e86121-37c6-4ece-a14c-a0ef6781c4c2', -- Coração de frango
  'b5b2cd54-1c62-479a-b277-5b57c53771fb', -- Lombo suíno
  'ae7dddfc-57d7-4631-98b2-c1e4f0b9cc68', -- Bisteca suína
  'c52a59ac-1381-46b4-98fc-38268129a5cc', -- Costela suína
  'db646cf1-2f7e-424a-b0be-de8ed3074997', -- Pernil suíno
  'ea162dff-d80b-4058-80a0-9bdb75f3523f', -- Paio
  '75075790-d5ca-4290-8e24-37df1a092207', -- Salsicha
  '4678a7bb-1536-4248-830e-3ef504c4fe33', -- Peito de peru
  '5a0d9ca4-4825-4376-8c49-874b979f047d', -- Salame
  '0e53109e-78b0-4a42-b317-f1196e89f7ef', -- Salmão
  '7034a096-64c9-429a-a85f-7a37b528660a', -- Tilápia
  '5aeb3170-7993-4d1e-9d8a-858bb72a739b', -- Bacalhau
  '34d6536d-2f05-4ddc-bdfe-972252818ebf', -- Lula
  'd2fa34ba-5ed7-468a-8b85-15c9d379e7d2', -- Robalo
  'ac0312b9-eff1-4306-a908-82e5445675f6', -- Truta
  'd07bc155-b53b-48b5-9680-20287db4b8aa', -- Pescada
  'c9df9c61-4cf4-4763-a0d1-5ac928202b9a', -- Merluza
  '0bb92540-51a3-49f4-8a06-d475be0bb876', -- Cação
  'ed688b04-bdab-4b08-872d-2c2250f1c899', -- Linguado
  'fb83cb89-7f74-4c31-8678-3327a5a39f4e', -- Atum fresco
  '071d7d18-d438-4a8a-94ff-02a79c37572c', -- Polvo
  '5ab43386-4a2e-4c1c-965d-ec2a1f191164', -- Mexilhão
  '19631443-e090-43c4-9f15-2056e13bef20', -- Vieira
  '02e5e39e-7077-46c0-b77c-d813f38db545', -- Carne de siri
  '0179e4ce-f395-4480-9335-0e32628bff5b', -- Camarão seco
  '0e6f2fcd-ee41-4160-a93f-55c2de288cbe', -- Kani
  'a0ba9dae-b70a-41fb-8fc6-6b0d543be5c5', -- Wagyu
  'fda95f1f-9a28-4a6e-a396-b46081739f61', -- Cordeiro
  '823d3f42-2f98-4cab-bf7e-430f3a988b7c', -- Pato
  '1cc58ea7-d74c-40f3-b5b8-a2c44ad17109', -- Codorna
  '024ebaf1-acee-44a4-9f42-c0d4716c115e', -- Ovos de codorna
  'a06b18fd-28c3-4d94-bb7f-6b7b445cb1e1', -- Rabada
  'af518d55-3b57-4663-aa44-47d570ea5190', -- Ossobuco
  'e5e46968-ad05-45b1-bf83-42cdeeae6b63', -- Língua bovina
  'b5783bef-991d-42f3-946a-83b3c9d6c735', -- Linguiça de frango
  '128748a3-8b26-4598-b3e9-548af644b8f3', -- Copa
  '70865396-5fc9-4dd2-ac6b-2fec4a260d57', -- Pancetta
  'cd0f58b1-bd34-4919-8f46-fc8a3b1a199a', -- Presunto cru
  'b0096d28-67b0-4aa5-8fc0-6e6637a09de5', -- Mortadela
  '7b0bfb3e-6c36-449e-9647-2d4908a58c98', -- Pintado
  '0b42d9d5-56b1-4bf5-bfcd-bc63869fd5e0', -- Tambaqui
  'ec62f2c4-a8f6-476b-bda8-bdd89e1a99f2', -- Pirarucu
  '6c1443a2-2f72-44b0-81c0-981859e173b2', -- Sardinha fresca
  '986730c8-1c61-4682-b1c4-a30c10fc471c', -- Aliche
  'dc87a5f3-6492-42a0-aae2-f2f5d984266f', -- Ostra
  '3efaf4f2-4516-4fe6-90e6-694671fdff19', -- Lagosta
  '650c9cf6-d8ec-48ff-bde9-85501f4750a1', -- Tofu
  '5f929ccb-b3ce-4c7d-8646-c87e250ce6ed'  -- Proteína de soja texturizada
);
update public.ingredients set category = 'dairy' where id in (
  '00eeae91-18ff-47ec-9238-918065e9c136', -- Leite
  '89edcff2-9ee6-4064-a332-9ac13255c00c', -- Mussarela
  '8a584dec-92b5-454e-96ff-80c5beb157a4', -- Queijo parmesão
  '6932b9c1-ea85-46b1-b15d-8a4f2bc70a56', -- Requeijão
  '2a341c20-aa4d-4c32-ac09-22866a048754', -- Creme de leite
  'ac465102-5e08-4861-96b7-6620ad56d771', -- Leite condensado
  '2ce359f2-b35c-455f-9f5d-cec44b49638e', -- Manteiga
  '311ea6a5-f35c-450c-a38b-917eb5bc7a45', -- Margarina
  'dabe14a8-29b6-40da-a7c2-467514a108ae', -- Iogurte natural
  '340c36fc-65ae-4d9c-9fd8-495bbf62e336', -- Cream cheese
  '8ae2a713-479e-4143-b5e9-4e57183e324c', -- Queijo prato
  '63e39085-b477-4620-afb8-42ea98f45d43', -- Queijo minas
  '3ef454ea-77ef-4357-baab-66e6979a78e4', -- Queijo coalho
  'c0990f51-c943-4d5e-96ec-e792c24b6132', -- Provolone
  '9552b388-ffeb-4f68-a457-bdfd2bf6a825', -- Gorgonzola
  'd9da0ed0-f0b9-47a1-8f99-67e8b998efaf', -- Ricota
  'e0cee796-bf07-436a-a5db-e76a3680f99a', -- Creme de leite fresco
  'd2105774-58f8-4a56-99ba-f47b87b4a9cc', -- Leite em pó
  'd55206f1-87f5-4313-a5fb-846057d9dadc', -- Leite de coco
  'fbcf6531-b4f6-4bf1-8171-e0b10eb5918a', -- Mascarpone
  '298f0123-21fb-4985-8760-62286fbf9561', -- Queijo brie
  '9753b9a3-9024-4fda-875b-47e5bd9a51a9', -- Queijo gruyère
  'd6bade8f-71c1-4983-a0ed-f76f1d7f809c', -- Queijo de cabra
  'fe5f8a62-1186-4d01-b05d-e15750c9c0bd', -- Burrata
  'd23310f1-a5e7-4d8b-97ef-86c9c0a20fe1', -- Iogurte grego
  '516c83dd-bfbe-4e75-b706-849ba6aa9b72', -- Manteiga ghee
  '0e60b5cb-c0de-4d2e-a1ca-70eca0b5ea83', -- Queijo cheddar
  '10941b69-8fb7-4c53-80eb-b470a74b1229', -- Queijo feta
  '5e0a0825-7300-4f2e-b63c-846112ef7ef8', -- Queijo pecorino
  '06e6f183-2208-489e-9c7e-1974b2570604', -- Queijo emmental
  '8f1dcfdb-521e-47d0-9ce9-7bcff39c27fc', -- Queijo canastra
  '1c663ad9-6d39-4d22-988e-c5d0018d54ba', -- Queijo cottage
  '1c44239d-27fb-4b4c-b9d8-361a27d7bc5a', -- Mussarela de búfala
  '274f2da8-cd94-477d-88d5-a76e6c1c4ae7', -- Nata
  '65734a86-48c0-4217-be8a-90a3ef919b5e', -- Coalhada seca
  '7a8926b6-bd14-4aa3-88d8-a6aa4bd0e7f5', -- Creme azedo
  '4029d40c-0e06-44d2-9338-c2e7f8f2a9c2', -- Leite de amêndoas
  '18785526-8e8a-49eb-a515-3cf96293d2b8', -- Leite de aveia
  '1fa23102-f8e8-45a9-8227-f948e3c79f3d'  -- Creme de coco
);
update public.ingredients set category = 'grains' where id in (
  'd1fd996e-0492-4cb1-89f4-ad7bfffdd4bc', -- Arroz
  '080aff5f-d903-413a-99ba-eed127b34240', -- Arroz integral
  'ac880ec9-995f-40f5-9074-421d39b24879', -- Feijão carioca
  'c106f290-9c23-4491-b1c3-ee158dacd9d4', -- Feijão preto
  'a74d90dc-c4d4-47ce-8918-854f8f2bf906', -- Lentilha
  '06381b6a-a72d-42ec-ad04-a56ae05857f0', -- Grão-de-bico
  '7359afb7-1629-440e-a86c-5aa0c83e4d7d', -- Macarrão
  '141a0201-3a6a-4502-a59b-9a4a29de9548', -- Massa de lasanha
  '8721b143-6451-4a24-8726-e721dcecd03b', -- Farinha de trigo
  '8991fbf9-fe82-447a-8c77-b1112bb06c5c', -- Farinha de mandioca
  '83e6d4f6-4127-492c-887d-3a403759df39', -- Farinha de rosca
  '18911eb1-3d12-47f4-a38b-c7689cfb723e', -- Fubá
  '4385ffbf-40b1-4463-881c-3264224c27b6', -- Aveia
  '08cb96cd-fcb4-44d1-97a3-9ece8f0bb08c', -- Amido de milho
  '692aeb32-d4f3-415c-8a9a-39783fa84ed9', -- Polvilho
  '13dd2706-5d57-4c37-bc18-9eaab26821af', -- Pão de forma
  'c2293762-4f88-419b-a75e-e3adeb87eebd', -- Pão francês
  '0eb73d97-02ee-4217-88e3-bd8ac1271831', -- Tapioca
  '5d3a202f-928c-4050-ab35-0d76cdb3c54e', -- Arroz arbóreo
  '8c1a49d8-3dce-40c2-80f1-db7ba789ace8', -- Feijão branco
  'cd9abee2-4887-4568-810f-e1fbdbf80cf2', -- Quinoa
  '2ef98cf7-c2b4-4504-8958-0565ab2ad5fa', -- Flocão de milho
  'efb0abe9-72b3-48cf-a5b9-d966270a90cb', -- Farinha de trigo integral
  'd0678cd8-7277-4dfd-a81d-12352eccc126', -- Massa de pastel
  'c91c41ca-8118-474a-b50a-727605669355', -- Pão de hambúrguer
  'd2d5fd2b-a2fc-4248-a396-f04671a85642', -- Pão sírio
  'a488c2b6-829b-462e-be94-02975e39327d', -- Farinha panko
  '5192250a-77a8-4ec4-8a2c-b0147978430c', -- Cuscuz marroquino
  'e2fcda74-30e0-4371-9e32-bd721996a17c', -- Arroz japonês
  '61fea2b2-0775-400c-8578-ee9309d4d5aa', -- Arroz basmati
  'b8799413-9ff6-4534-a861-a3251062801d', -- Arroz parboilizado
  'dcf2b7d3-e8d5-4f03-a343-60c5e90ab9ad', -- Arroz negro
  'a19a950f-4082-4867-ae55-2b3d125e9997', -- Feijão-fradinho
  '004e8d3e-33a9-43e0-8940-58e9d33eb875', -- Feijão vermelho
  '592be685-c589-4f84-a89d-7e2117e6ec49', -- Lentilha vermelha
  'e707bd9f-36cf-4f41-a9e4-73d2a6872447', -- Trigo para quibe
  'cade7b07-0eef-46a5-a3c2-71b10d592e64', -- Cevadinha
  '8a94ec1b-4bb2-48c1-aba8-8514659e25d5', -- Milho para pipoca
  '009a178e-5d3b-4de5-afd1-0c4da779956d', -- Farinha de arroz
  'e2680bc2-4470-4dba-90d1-c762297715a2', -- Farinha de amêndoas
  'ee112fb4-995f-46bf-b089-97e0c6293d5e', -- Farinha de milho
  'a8e6b406-f7c1-4d58-9567-d507dd2a07fc', -- Fécula de batata
  '5ab1dd4b-8ce1-4e71-a827-07867c3be3fc', -- Massa folhada
  '298f6f7a-9906-4402-9710-99bbb315fd5b', -- Massa filo
  '7e915cb5-6d0b-465a-98ed-0f68be19d1fe', -- Espaguete
  '2f7637fc-f9f3-43ee-b110-fea966eba79e', -- Penne
  '72386d5e-30f7-49f9-b2ea-25910e399366', -- Nhoque
  '84be3672-7576-43e1-a86b-78349307a7a0', -- Macarrão de arroz
  '81ed2489-2f42-49ee-b60f-06174f0827f9', -- Macarrão para yakissoba
  '35cc4c28-3f4e-4ab5-a87f-9ea2a3f3fcc2', -- Tortilha
  '726077db-6ffb-43e5-9011-06247ffee8e8'  -- Pão italiano
);
update public.ingredients set category = 'spices' where id in (
  '0af00cd4-f4ec-46fd-b033-9e431af611fb', -- Sal
  '03b53493-fc90-4910-9b40-a2a48fba1faa', -- Pimenta-do-reino
  'd277f4ee-dee7-475e-9495-2545ee4d546f', -- Orégano
  '5119f08d-5f7f-48f6-b4bc-93717d2630e0', -- Páprica doce
  'e30848e5-8d5a-47d5-a35d-f82eb4f30fb1', -- Páprica defumada
  'f65c4261-83e8-499a-aaa1-1d7ff72fbeab', -- Páprica picante
  '59edcec8-bc79-424a-b9f1-a1efbaf5eeb2', -- Cominho
  '26932192-fd3a-4a5b-8111-d129d7a509ae', -- Louro
  '53892e61-152a-4c46-bc48-8e5b10b305a9', -- Colorau
  '4137ebf8-72a3-4747-873a-8b03adb1bb91', -- Caldo de galinha
  'd9e6987f-1df8-476f-8094-747aa959cfd5', -- Caldo de carne
  'aadaad27-f19e-4725-9cc1-0534a6fe9229', -- Caldo de legumes
  '1aa11474-3e51-4e1b-89ed-974f8b46874c', -- Sal grosso
  'cf0e1c8d-4374-4559-bed0-acee4ae15126', -- Pimenta calabresa
  'f4f6c13c-d433-432b-b8b4-bdcb4f035afd', -- Noz-moscada
  'cdfaeff7-b487-459f-92d9-a299d99b7f00', -- Canela
  'ca1a932a-6cac-4eba-873a-cb2fa0998625', -- Cravo-da-índia
  'ad165deb-8c97-4fcf-af07-87f4889a4c31', -- Curry
  'b03f9697-ef6a-469b-818d-bcb59c5d309d', -- Cúrcuma
  'b69dc520-6778-41ad-95fb-23c9d4bc5251', -- Ervas finas
  '6cf669f2-e1f3-467d-9bf7-359a4ff2257a', -- Pimenta-da-jamaica
  '89c9b788-2df1-44c0-ae2c-86501c7a8da5', -- Pimenta-caiena
  '923c68c8-f6d6-46f9-9d38-6ba2719fea24', -- Pimenta-do-reino branca
  '107e7d8b-ae2e-4b42-95a6-8fe981f1dd18', -- Pimenta-rosa
  '5109a3ce-a9d6-4321-8a7f-8662fd622423', -- Pimenta-síria
  'b237f5ff-f912-4ba9-b14f-de7fc44b8658', -- Alho em pó
  '67577f46-4fec-4cdb-a0b8-a46f2f32cf92', -- Cebola em pó
  'd91cb95f-561a-434b-b990-54e655a77a0c', -- Gengibre em pó
  '9b0757c4-7a71-48c8-b510-b207036e3500', -- Canela em pau
  'd1323d30-9057-40c2-9e63-022503808fbe', -- Erva-doce
  'c3f925d3-9b29-4786-b154-e17161eab00d', -- Cardamomo
  'bfaba9fb-1531-4c85-95cd-6825d5d13b5b', -- Anis-estrelado
  '78a1883f-f5c4-4de5-948a-edf5d86e7f53', -- Coentro em grão
  'f8750315-73af-4702-8bcd-191aebc9f278', -- Mostarda em grão
  'c776df4a-8c79-49b8-9c54-a2dd20de95e1', -- Manjerona
  '1c1cf8cf-0a35-49a3-8e4f-5e99c3208bf5', -- Estragão
  '46bad4ee-c269-4ccc-9eed-c1e40a751fbc', -- Ervas de Provence
  'e9891e3c-8d21-42be-958a-e96851eb46fc', -- Garam masala
  '5771e872-8699-4253-9012-1321ebdfd447', -- Chimichurri
  '67551b1a-9fce-417a-810d-7d6afb428f46', -- Lemon pepper
  'cf103940-cd56-4333-96d4-c6f5cb860aba', -- Tempero baiano
  '4b6fcb28-8b95-42c1-acc9-79226063fab1', -- Sal rosa
  'b5af1935-5445-4355-a2f1-b23bee5b2875', -- Zaatar
  '5125c97a-8e45-4cf4-91d6-939252050bec', -- Zimbro
  '4523a684-5522-46be-ac2c-4b3dd2d15e31', -- Sumac
  '173032e3-7eda-47cf-9fc9-b0eedfcc9fd8', -- Açafrão (pistilos)
  '791eac2d-ee16-4e71-8936-ff43fdee2645'  -- Cumaru
);
update public.ingredients set category = 'sauces' where id in (
  'ade458a4-8766-4179-b323-513ab5d315e8', -- Molho de tomate
  '5183a21f-97c5-4a1d-b73f-f7a8280b6cc1', -- Extrato de tomate
  '38dd0d98-6885-4d46-b43c-1b43851441b9', -- Azeite
  'a1d5e691-d889-4942-9072-25c70db126d2', -- Óleo
  'fcf17a66-50d5-4740-85f7-95c8755f28da', -- Vinagre
  '2b8f920b-d04f-4a7c-8ad5-d53aefd7da29', -- Shoyu
  'ded314d3-7e07-47a0-98e9-3b54e2b6d0be', -- Maionese
  '1431a4ab-e079-47ba-810f-e3ce14c73ff2', -- Mostarda
  '67c50c57-167e-4173-9746-a012b24717ce', -- Ketchup
  '6c8a3de2-2825-4e02-b92f-db0a6e3847f9', -- Tomate pelado
  '2488cc58-cb21-4465-a00f-f720d6bdc4a0', -- Molho inglês
  '1c0c684a-7368-4cd5-b377-ff098abfac69', -- Molho de pimenta
  '5e810af5-d796-4297-b399-1f261d5b993b', -- Molho barbecue
  'b7228cee-a1c3-4d9e-b77e-55054da39424', -- Vinagre balsâmico
  '221cbdae-0b16-41c3-874f-2c8dda8c6bd6', -- Azeite de dendê
  '43b90b93-9b19-4bb9-a6b9-b0d38aaff830', -- Alcaparra
  '074ab3e6-3c8c-4525-b773-65d06cac307c', -- Mostarda dijon
  '6c9cc846-7cbf-4e97-a511-bccff88d2f23', -- Molho de ostra
  'aba381c3-4dae-48b3-a23e-55d7df2f354c', -- Óleo de gergelim
  '2758e9fb-486e-4b47-a9be-9bae2ce4c282', -- Missô
  'a1a745d0-cf13-4a1b-94c3-542aa0948ad5', -- Mirin
  '413e0db9-58ae-4355-affe-919f524a718c', -- Molho teriyaki
  'a4c460ac-5491-4038-99ef-71607aa1e709', -- Tahine
  '98e3324c-02bd-4641-b2d6-db9b95073446', -- Vinagre de maçã
  'd8175503-3005-4b69-bbc5-4cc82cd80619', -- Vinagre de arroz
  '7b7aac6b-a67b-4d98-8cef-9d5964c28434', -- Wasabi
  '4dc49108-24fa-4784-82ec-15cb15d50f7f', -- Raiz-forte
  '68c778ac-b899-496d-abee-c02c62e162d3', -- Gochujang
  'a1dfb819-c54b-4fc7-a73a-e348b8d9edb8', -- Molho de peixe
  '7d216641-6245-41be-a6d6-0622183cf96f', -- Sriracha
  '3ada4389-bd91-4c2a-a6fe-cdba4d443dde', -- Molho hoisin
  '92a3c491-a6b1-49b8-9f09-57601e555530', -- Pasta de curry
  '42fe3115-e774-445c-b03f-d37081a760a8', -- Harissa
  'd914900d-29b8-41ee-8f2f-cfa4bf4afa23', -- Vinagre de vinho tinto
  '205173cd-5664-4ff9-bbea-33b8558f20af', -- Vinagre de vinho branco
  '87a264b7-927a-4192-af85-93cbd72d97bb', -- Óleo de coco
  '05e101b5-1b00-433d-b913-9071299c8188', -- Banha de porco
  'f61aaed4-dded-47d5-816d-93dfe53cdf49', -- Milho verde
  '3661eb92-dc4e-4746-84e9-7c0c9dcd8e27', -- Ervilha
  'ce47f31e-531c-4546-a11a-592d68884394', -- Azeitona
  '7520517d-6109-4084-89f4-4c461f1fef80', -- Palmito
  'dab46eb8-352d-4621-ae77-c6c1270c6931', -- Picles
  '7d1871aa-be21-4afe-9466-c42807e7db22', -- Tomate seco
  'b82e2e8b-db58-45a2-a882-c060a7107622'  -- Pimenta-biquinho
);
update public.ingredients set category = 'sweets' where id in (
  '74a506ee-7a58-46e8-9520-d6980cbba132', -- Açúcar
  '1df4d82a-9c46-4351-bef9-8e2909e8a457', -- Açúcar mascavo
  '03fb7442-bf54-463d-8f65-5a7f5bcd6f80', -- Açúcar de confeiteiro
  '97eec0e5-84e4-4c7c-a412-bc62b6b0cd78', -- Açúcar demerara
  'd33c0cbd-0557-47f6-b591-c215af599c5c', -- Mel
  '600125c8-10c6-44af-b48c-a3f950aeb3ad', -- Fermento em pó
  '1c65de2c-0f79-4421-939f-63facad57b6f', -- Fermento biológico
  '74f9ed67-56a1-4607-8723-711de4208ab1', -- Bicarbonato de sódio
  '6e61e0c5-8fab-4ac6-8015-e090119d097a', -- Chocolate em pó
  '8a08a3d0-52ed-4b2a-94e3-8750625d906b', -- Cacau em pó
  '443a89d1-01ec-45e3-ac3c-3de870c85b08', -- Chocolate meio amargo
  '3ef6dfc7-fc7a-4348-9ab7-0a3a463229e9', -- Chocolate branco
  'f15a8ba9-2b87-492e-8821-e3807ea95025', -- Chocolate ao leite
  '388c502f-e5d1-4424-b1cc-14f845b7de1a', -- Chocolate granulado
  '1ca0f87f-59f8-4e9c-9bb4-e80331aa6a02', -- Gotas de chocolate
  'd4463a4f-bfc7-476b-b07d-63ea8aab2d7d', -- Essência de baunilha
  '9c72bb7e-622b-4da4-b08f-fc5ac1be1642', -- Fava de baunilha
  'dee9d9d1-302b-4fd6-a5e1-4562a9dfb058', -- Doce de leite
  'e077d067-5292-476d-8590-0bdd37f59c49', -- Gelatina sem sabor
  '42a138c0-7bad-41d1-ba4e-93742bb0ecf9', -- Glucose de milho
  'ab2e35b7-ad4f-47af-a824-eb42d29af8fb', -- Melado de cana
  '4b8fb0c4-5ca8-40f5-bf5f-0afaedd7d0c8', -- Rapadura
  '651746c5-7af8-465e-98df-88ff2c08bd77', -- Creme de avelã
  '4b5dd61b-0312-46be-b96d-d319e84d0cee', -- Geleia
  '2511bbc1-1c12-4e43-a542-8fe8f015aa39', -- Cremor tártaro
  'd9300e66-8608-4e29-be64-ab7200f1e334', -- Ágar-ágar
  '2cfbbd54-2e5e-4ec9-8837-24466dd1ddc6', -- Corante alimentício
  '8e82d862-fa27-4d71-b648-2503e9a1274a', -- Biscoito champanhe
  '664ae6bf-3ae1-4518-8cca-f028b3dc57df', -- Biscoito de maisena
  'b004e4cb-2e17-40f0-8b0d-df8907c588a0', -- Frutas cristalizadas
  '75ca4b1a-b9f1-4536-a6cf-a87e5ee350d4'  -- Coco ralado
);
update public.ingredients set category = 'nuts' where id in (
  'b153e600-3f7e-4216-831f-496a938003ce', -- Castanha-de-caju
  'bbf2008e-0d02-4982-904e-697ba2588be2', -- Castanha-do-pará
  '36278618-7c58-4d1b-a285-2fc987cc78e6', -- Amendoim
  'fe63bc68-ac74-4bd6-81c4-f1791ab1660d', -- Nozes
  '69140c37-4c01-4587-bdbf-8ce5f4d506b0', -- Pistache
  'a7de8b89-877a-422a-b70f-e97e767af87e', -- Amêndoas
  '60a409cb-843a-41ee-a732-26933902a89f', -- Avelã
  'e49a3ffe-2b50-409f-a1a1-56cbc32193f9', -- Macadâmia
  '2328616b-c61c-4ae7-bc8d-8c521200bfe1', -- Noz-pecã
  'a5c3309b-817f-4ff3-aeca-08cd7fd4276e', -- Pasta de amendoim
  'e55b2098-0ab1-4ab3-bb8e-b3dee43c6602', -- Semente de girassol
  '2cf0d8c4-5071-40df-a08c-4ef8e4d75ba3', -- Semente de abóbora
  '2285e18b-334c-49d8-8df4-bfa43638422e', -- Chia
  'ac973b84-1ece-4b04-9807-5bd8dfe24f78', -- Linhaça
  '73823fae-4b3b-4f86-b8e3-3987abce23c2', -- Gergelim
  '0f7682a5-39b5-418c-8bc8-d10f80e964f8', -- Uva-passa
  '50a9f865-89b2-4505-871c-2a94182a9a4b', -- Damasco seco
  '767641e6-1ba1-446c-82e0-5ddbbcac3b1f', -- Figo seco
  '62426c96-1f7c-44fe-89a8-17ebfae7f1da', -- Tâmara
  '81a25ca1-99ae-4b88-a9a3-bcc577bb51c4', -- Ameixa seca
  '5f64f572-0902-43d7-8733-f41617d77c04'  -- Cranberry desidratado
);
update public.ingredients set category = 'drinks' where id in (
  '5a53be89-392e-45db-8e0f-ca9515d76149', -- Café
  '5ebb204b-2996-4513-a385-95b462932669', -- Vinho tinto
  '33a5f90c-1035-4f68-9b16-b1fa77cbb191', -- Vinho branco
  'e3dc04a3-c8b5-4e1f-a73e-fb52ecf95584', -- Vinho do Porto
  '442c925e-25d6-434b-8744-44dd60cf7685', -- Cerveja
  'e5352c7f-ff3f-4a05-bc01-7feb7f4333c5', -- Saquê
  'e8346f61-542e-4a29-8888-dec99081d6e5', -- Cachaça
  'e4cc78df-3592-48ee-bd51-f25e27510f50', -- Conhaque
  '51d311a0-37dc-4085-b345-8f51cba7d9ee'  -- Rum
);
update public.ingredients set category = 'other' where id in (
  '886539a9-58f2-4376-87d5-01d1aecf7d62', -- Água
  '86848169-283e-42cb-921c-efe72c0e01d3', -- Água quente
  'f5a24b45-564a-4a18-a4bb-abfb97cca725'  -- Batata palha
);
