---
layout: post
title: "Microsoft Purview Information Protection — Guide de déploiement complet"
date: 2024-12-01
lang: fr
category: Security
excerpt_text: "Guide complet pour déployer Microsoft Purview Information Protection : étiquettes de sensibilité, DLP, eDiscovery et plan de déploiement en 5 phases."
lang_other_url: /posts/microsoft-purview-information-protection-complete-deployment-guide/
lang_other_label: English
slug: microsoft-purview-information-protection-guide-deploiement-complet
---

Microsoft Purview Information Protection (MPIP) est la solution Microsoft pour classifier, étiqueter et protéger les données sensibles — emails, fichiers Office, PDFs, et bien plus. Ce guide couvre le déploiement complet : de la stratégie d'étiquetage jusqu'au DLP et l'eDiscovery.

## Les 4 piliers de MPIP

Microsoft Purview Information Protection repose sur quatre piliers :

| Pilier | Objectif |
|--------|----------|
| **Know** | Identifier et classifier vos données sensibles |
| **Protect** | Appliquer des contrôles d'accès et de chiffrement |
| **Prevent** | Bloquer les fuites de données avec DLP |
| **Govern** | Gérer le cycle de vie des données |

---

## Prérequis et licences

Le niveau de licence détermine directement les fonctionnalités disponibles.

### M365 E3 — Fonctionnalités de base

Avec E3, vous avez accès à :
- Création et publication d'étiquettes de sensibilité
- **Étiquetage manuel uniquement** (par l'utilisateur)
- DLP basique (Exchange, SharePoint, OneDrive)
- eDiscovery Standard (recherche de contenu + conservation légale)

### M365 E5 / Microsoft Purview Suite — Fonctionnalités avancées

L'add-on E5 Compliance (renommé **Microsoft Purview Suite** en octobre 2025) débloque :
- **Auto-labeling** côté service (sans action utilisateur)
- **AIP Unified Labeling Scanner** pour les partages de fichiers on-premises
- **DLP avancé** : endpoints Windows, Teams, navigateurs Chrome/Edge
- **Content Explorer** et **Activity Explorer** (audit complet)
- **eDiscovery Premium** (analyse IA, révision de documents, exports légaux)

> **Note** : Si vous avez le SKU *Azure Information Protection P2* ou *M365 E5 Compliance*, ces licences ont été intégrées dans le **Microsoft Purview Suite** depuis octobre 2025.

---

## Taxonomie des étiquettes de sensibilité

Une taxonomie bien pensée est critique. Voici une structure recommandée pour une organisation de taille intermédiaire :

| Étiquette | Usage | Chiffrement |
|-----------|-------|-------------|
| **Public** | Contenu destiné à l'extérieur | Non |
| **Internal** | Usage interne général | Non |
| **Restricted** | Données confidentielles limitées | Optionnel |
| **Confidential** | Données sensibles (RH, Finance) | Oui |
| **Confidential\Partners** | Partagé avec partenaires spécifiques | Oui (domaines autorisés) |
| **Secret-VIP** | Direction, M&A, litiges | Oui (accès très restreint) |

### Règles de conception

- Maximum **5 à 7 étiquettes** pour l'adoption utilisateur
- Évitez les sous-étiquettes trop profondes (max 2 niveaux)
- Nommez les étiquettes pour ce qu'elles **protègent**, pas pour qui les utilise
- Documentez chaque étiquette avec des exemples concrets

---

## Configuration des étiquettes dans le portail

### Étape 1 — Créer l'étiquette

Dans le **Portail Microsoft Purview** > Information Protection > Étiquettes :

1. Cliquez sur **+ Créer une étiquette**
2. Renseignez le nom, la description utilisateur, et la description admin
3. Choisissez le scope : **Fichiers & emails** et/ou **Réunions Teams**

### Étape 2 — Configurer la protection

Pour les étiquettes Confidential et Secret-VIP :
- Activez le **chiffrement**
- Choisissez **Attribuer des autorisations maintenant** ou **Laisser les utilisateurs attribuer**
- Définissez les autorisations : Viewer, Reviewer, Co-Author, Co-Owner
- Paramétrez l'expiration si nécessaire

### Étape 3 — Configurer le marquage visuel

- **En-tête** : texte, couleur, alignement
- **Pied de page** : idem
- **Filigrane** : texte diagonal, taille, couleur

> Les marquages visuels ne sont pas des contrôles de sécurité — ils servent à sensibiliser les utilisateurs.

### Étape 4 — Publier via une stratégie d'étiquette

1. **Information Protection** > **Stratégies d'étiquette** > **Publier des étiquettes**
2. Sélectionnez les étiquettes à publier
3. Choisissez le scope utilisateurs/groupes (commencez par un groupe pilote)
4. Configurez les paramètres par défaut et l'étiquetage obligatoire
5. Nommez la stratégie et publiez

La synchronisation prend **jusqu'à 24 heures** vers les clients Office.

---

## Auto-labeling (E5 requis)

L'auto-labeling permet d'étiqueter automatiquement le contenu qui correspond à des règles SIT (Sensitive Information Types).

### Deux modes

**Côté client (simulation)** — L'étiquette est suggérée à l'utilisateur dans Office.

**Côté service (automatique)** — L'étiquette est appliquée directement dans SharePoint/OneDrive/Exchange, sans action utilisateur.

### Configuration

1. **Information Protection** > **Auto-labeling**
2. Créez une nouvelle stratégie
3. Choisissez les workloads (Exchange, SharePoint, OneDrive)
4. Définissez les conditions avec des SITs prédéfinis ou personnalisés
5. **Lancez d'abord en mode simulation** pour valider avant activation

> Exécutez toujours la **simulation** pendant 7 à 14 jours avant d'activer l'auto-labeling en production. Analysez les résultats dans Activity Explorer.

---

## AIP Unified Labeling Scanner (E5 requis)

Le scanner AIP permet d'étiqueter les fichiers sur des partages réseau Windows et des serveurs de fichiers on-premises.

### Architecture

```
[Serveur Scanner]
  ├── Rôle : Windows Server 2016/2019/2022
  ├── SQL Server : pour la base de données du scanner
  ├── Compte de service : compte dédié avec droits minimaux
  └── Connexion : vers Microsoft 365 via le réseau
```

### Systèmes d'exploitation supportés

- Windows 10 / 11
- Windows Server 2012 R2, 2016, 2019, 2022

### Installation et configuration

```powershell
# 1. Installer le client AIP
Install-Module -Name AIPService

# 2. Installer le scanner
Install-AIPScanner -SqlServerInstance "SQLSERVER\Instance" -Cluster "ClusterName"

# 3. Authentifier le scanner
Set-AIPAuthentication -AppId "<AppId>" -AppSecret "<Secret>" -TenantId "<TenantId>"

# 4. Configurer les repositories
Add-AIPScannerRepository -Path "\\server\share"

# 5. Lancer un scan de découverte
Start-AIPScan -Reset
```

---

## Data Loss Prevention (DLP)

Le DLP empêche le partage non autorisé de données sensibles.

### Stratégie de déploiement DLP

| Phase | Action |
|-------|--------|
| 1 | Inventaire des données sensibles (Content Explorer) |
| 2 | Création de règles DLP en **mode test** |
| 3 | Analyse des correspondances (faux positifs/négatifs) |
| 4 | Activation des **Policy Tips** (avertissements utilisateur) |
| 5 | Activation des **blocages** après validation |

### Workloads couverts

- **Exchange** : emails entrants/sortants
- **SharePoint / OneDrive** : fichiers partagés
- **Teams** : messages et partages de fichiers
- **Endpoints Windows** (E5) : activité locale sur postes gérés

### Exemple de règle DLP — Numéros de carte bancaire

```
Condition : Contenu contient [Credit Card Number] avec confiance ≥ 85%
             ET partagé avec [Personnes extérieures à l'organisation]
Action    : Bloquer le partage
             Envoyer une notification à l'utilisateur
             Alerter l'équipe de sécurité
Exception : Groupe [Finance-Authorized]
```

---

## eDiscovery

Microsoft Purview offre trois niveaux d'eDiscovery selon la licence.

### Niveaux et licences

| Niveau | Licence | Capacités |
|--------|---------|-----------|
| **Content Search** | E3 | Recherche dans Exchange, SharePoint, Teams |
| **eDiscovery Standard** | E3 | + Cas, conservations légales, exports |
| **eDiscovery Premium** | E5 | + Analyse IA, révision, déduplication, OCR |

### Workflow eDiscovery Premium

1. **Créer un cas** dans le portail Purview
2. **Ajouter des dépositaires** (custodians) et leurs sources de données
3. **Mettre en conservation légale** les sources identifiées
4. **Lancer une collection** avec les requêtes de recherche
5. **Réviser** dans le jeu de révision (filtres, annotations, tags)
6. **Analyser** : themes, near-duplicates, email threads
7. **Exporter** au format requis (PST, PDF, natif)

---

## SuperUser / Azure RMS Super User

Le rôle **Super User** permet de déchiffrer tout contenu protégé par Azure RMS, utile pour l'eDiscovery ou la récupération d'urgence.

### Règles importantes

- N'activez **jamais** ce rôle de façon permanente
- Activez uniquement pour la durée de l'opération
- Toutes les actions sont tracées dans les **logs d'audit Azure AD**
- Utilisez un compte dédié pour ce rôle

```powershell
# Activer la fonctionnalité Super User sur le tenant
Enable-AipServiceSuperUserFeature

# Ajouter un utilisateur au groupe Super User
Add-AipServiceSuperUser -EmailAddress "admin@domain.com"

# Vérifier les Super Users actifs
Get-AipServiceSuperUser

# Désactiver après utilisation
Disable-AipServiceSuperUserFeature
```

---

## Plan de déploiement en 5 phases

### Phase 1 — Inventaire (Semaines 1-2)
- Activer Content Explorer
- Identifier les types de données sensibles présents
- Recenser les sources : Exchange, SharePoint, OneDrive, partages réseau

### Phase 2 — Taxonomie et pilote (Semaines 3-5)
- Définir la taxonomie des étiquettes avec les métiers
- Créer et configurer les étiquettes dans le portail
- Déployer sur un groupe pilote (20-50 utilisateurs)
- Former les utilisateurs pilotes

### Phase 3 — Déploiement global (Semaines 6-10)
- Élargir la stratégie d'étiquette à toute l'organisation
- Activer l'auto-labeling en mode simulation
- Déployer les stratégies DLP en mode test

### Phase 4 — Activation (Semaines 11-14)
- Activer l'auto-labeling après validation de la simulation
- Passer le DLP en mode actif workload par workload
- Déployer le scanner AIP sur les partages on-premises

### Phase 5 — Optimisation (Continue)
- Monitorer via Activity Explorer et les alertes DLP
- Affiner les règles selon les faux positifs
- Former les nouveaux utilisateurs
- Revue trimestrielle des étiquettes et des règles

---

## Points d'attention pour le déploiement

**Adoption utilisateur** — L'étiquetage manuel échoue si les utilisateurs ne comprennent pas pourquoi. Investissez dans la formation et les communications internes avant le déploiement.

**Faux positifs DLP** — Les SITs prédéfinis (numéros de carte, SSN) génèrent souvent des faux positifs. Toujours tester en mode simulation avant d'activer les blocages.

**Chiffrement et compatibilité** — Le chiffrement RMS peut casser des flux automatisés (outils tiers, scripts de traitement). Identifiez ces flux en amont et créez des exceptions spécifiques.

**Gouvernance des étiquettes** — Une fois une étiquette publiée et utilisée, la modifier ou la supprimer est complexe. Prenez le temps de concevoir la taxonomie correctement dès le départ.
