# Dossier d’architecture — Padel Booking

## 1. Objectif du document

Ce document présente l’architecture technique de l’application **Padel Booking**.

L’objectif est d’expliquer l’organisation générale du projet, les technologies utilisées, la séparation entre le frontend, le backend et la base de données, ainsi que le type d’architecture mis en place dans chaque partie de l’application.

L’application permet de gérer une plateforme de réservation de matches de padel avec plusieurs sites, plusieurs terrains, différents types de membres, des matches publics et privés, des paiements, des invitations, des notifications, des dettes, des pénalités et des statistiques administratives.

---

## 2. Vue globale de l’architecture

L’application repose sur une architecture web séparée en trois parties principales :

```text
Frontend Angular  →  API REST Spring Boot  →  Base de données MySQL
```

Le frontend est responsable de l’interface utilisateur.  
Le backend contient la logique métier et expose une API REST.  
La base de données stocke les sites, les terrains, les membres, les matches, les paiements, les dettes, les pénalités et les notifications.

Cette séparation permet de distinguer clairement les responsabilités :

- le frontend affiche les données et permet à l’utilisateur d’interagir avec l’application ;
- le backend valide les règles métier et communique avec la base de données ;
- la base de données garantit la persistance et la cohérence des données.

---

## 2.1 Type d’architecture utilisé

Le projet Padel Booking utilise une architecture web séparée en deux applications principales : un frontend Angular et un backend Spring Boot. Ces deux parties communiquent entre elles grâce à une API REST.

L’architecture générale peut être résumée ainsi :

```text
Frontend Angular (client) → API REST Spring Boot (serveur) → Base de données MySQL
```

### Architecture utilisée dans le frontend

Le frontend utilise une architecture de type **Single Page Application (SPA)** basée sur Angular.

Cela signifie que l’application est chargée dans le navigateur et que la navigation entre les pages se fait principalement côté client grâce à Angular Router, sans recharger toute la page à chaque action.

Le frontend repose aussi sur une architecture **orientée composants**. Chaque partie visible de l’interface est séparée en composants Angular. Par exemple, le menu, l’en-tête, les pages de réservation, les pages de paiement, les invitations ou les tableaux de bord administrateur sont organisés dans des composants distincts.

L’organisation du frontend suit également une logique **feature-based architecture**, c’est-à-dire une organisation par fonctionnalités. Les pages principales sont regroupées dans le dossier `features`, tandis que les éléments communs sont séparés dans les dossiers `core`, `layout` et `shared`.

La structure générale est la suivante :

```text
src/app
  core/       → services principaux et appels API
  features/   → pages et fonctionnalités métier
  layout/     → éléments communs de mise en page
  shared/     → composants réutilisables
```

Le dossier `core` contient principalement les services Angular responsables de la communication avec le backend. Ces services centralisent les appels HTTP vers l’API REST, par exemple pour les matches, les paiements, les réservations, les dettes, les pénalités ou les statistiques.

Le dossier `features` contient les grandes fonctionnalités de l’application, comme la réservation, le paiement, les matches, les invitations privées, le profil utilisateur, les dettes et les dashboards administrateur.

Le dossier `layout` contient les éléments communs de l’interface, comme le menu, l’en-tête et le pied de page.

Le dossier `shared` contient les composants réutilisables, comme les cartes statistiques, les en-têtes de page, les états vides ou les composants communs de formulaire.

Le frontend utilise également **Tailwind CSS** pour faciliter la création d’une interface moderne et responsive. Les classes Tailwind permettent d’adapter rapidement l’affichage selon la taille de l’écran. Cela permet d’avoir une interface plus lisible sur ordinateur, tablette ou écran plus petit.

Cette architecture permet de séparer clairement l’affichage, la navigation, les composants réutilisables et les appels API. Elle rend aussi le frontend plus lisible, plus maintenable et plus facile à faire évoluer.

### Architecture utilisée dans le backend

Le backend utilise une architecture **en couches**, aussi appelée **layered architecture** ou architecture **n-tiers**.

Cette architecture sépare le code backend en plusieurs couches ayant chacune une responsabilité précise :

```text
Controller → Service → Repository → Base de données
```

La couche `Controller` expose les endpoints REST. Elle reçoit les requêtes HTTP du frontend, récupère les données envoyées et retourne les réponses JSON.

La couche `Service` contient la logique métier. C’est dans cette couche que sont appliquées les règles importantes du projet, comme la création d’un match, la limite de quatre joueurs, les règles selon le type de membre, les invitations privées, les paiements, les pénalités, les dettes et les règles automatiques de la veille.

La couche `Repository` permet d’accéder à la base de données grâce à Spring Data JPA. Elle contient les méthodes de recherche, de sauvegarde et de suppression des données.

La couche `Entity` représente les tables de la base de données sous forme de classes Java. Par exemple, les entités `Member`, `Match`, `MatchParticipant`, `Payment`, `MemberDebt`, `BookingPenalty` ou `UserNotification` correspondent aux tables principales du modèle relationnel.

Le backend utilise également des `DTO` afin de ne pas exposer directement les entités JPA au frontend. Les DTO servent à structurer les données envoyées et reçues par l’API.

Le backend utilise aussi **Lombok** pour réduire le code répétitif dans les classes Java. Cela permet d’éviter d’écrire manuellement certains getters, setters, constructeurs ou méthodes comme `toString`.

Le backend suit donc une architecture REST en couches :

```text
Frontend Angular
    ↓
REST Controller
    ↓
Service métier
    ↓
Repository JPA
    ↓
Base de données MySQL
```

Cette organisation permet de mieux séparer les responsabilités, de faciliter les tests, de limiter le couplage entre les différentes parties du code et de rendre le projet plus maintenable.

---

## 3. Technologies utilisées

### 3.1 Frontend

Le frontend est développé avec les technologies suivantes :

```text
Angular
TypeScript
HTML
CSS
Tailwind CSS
Angular Router
Reactive Forms
Signals Angular
HttpClient
```

Angular est utilisé pour construire une interface dynamique et structurée sous forme de composants.

TypeScript permet d’avoir un code plus fiable grâce au typage.

Angular Router permet de gérer la navigation entre les différentes pages de l’application, comme l’accueil, les terrains, les matches, les invitations, les réservations, le paiement ou les pages administrateur.

Reactive Forms est utilisé pour gérer certains formulaires de manière plus structurée.

Les Signals Angular sont utilisés pour gérer certains états de l’interface de façon moderne et réactive.

HttpClient permet au frontend de communiquer avec le backend Spring Boot via l’API REST.

Tailwind CSS est utilisé pour la mise en page, le design et le responsive. Il permet de créer rapidement des interfaces adaptées aux différentes tailles d’écran grâce aux classes utilitaires et aux breakpoints responsive.

---

### 3.2 Backend

Le backend est développé avec les technologies suivantes :

```text
Java
Spring Boot
Spring Web
Spring Data JPA
Hibernate
Maven
Lombok
Swagger / OpenAPI
JUnit
Mockito
```

Java est le langage principal utilisé côté backend.

Spring Boot permet de créer une API REST structurée et facilement testable.

Spring Web est utilisé pour exposer les endpoints HTTP consommés par le frontend Angular.

Spring Data JPA et Hibernate permettent de faire le lien entre les entités Java et les tables MySQL.

Maven est utilisé pour gérer les dépendances, compiler le projet et lancer les tests.

Lombok est utilisé pour réduire le code répétitif dans les classes Java, notamment grâce aux annotations comme `@Getter`, `@Setter`, `@NoArgsConstructor`, `@ToString` ou `@EqualsAndHashCode`.

Swagger / OpenAPI permet de documenter automatiquement l’API REST et de tester les endpoints depuis une interface web.

JUnit et Mockito sont utilisés pour les tests automatisés du backend.

---

### 3.3 Base de données et environnement

La base de données utilisée est :

```text
MySQL
```

Elle est lancée avec Docker grâce à un fichier `docker-compose.yml`.

Les scripts SQL d’initialisation sont placés dans :

```text
db/init/01-schema.sql
db/init/02-seed.sql
```

Le premier fichier crée la structure de la base.  
Le second fichier insère les données de test.

Docker permet de lancer facilement la base de données dans un environnement local reproductible.

---

## 4. Organisation des dépôts

Le projet est séparé en deux dépôts Git :

```text
padel-booking-backend
padel-booking-frontend
```

Cette séparation permet de distinguer clairement le code du backend et celui du frontend.

Le dépôt backend contient principalement :

```text
src/
db/
docker-compose.yml
pom.xml
docs/
```

Le dépôt frontend contient principalement :

```text
src/
angular.json
package.json
docs/
```

Les documents d’exploitation et d’architecture sont placés dans le dossier `docs`.

---

## 5. Architecture du frontend

Le frontend est organisé autour de plusieurs dossiers principaux :

```text
src/app
  core/
  features/
  layout/
  shared/
```

### 5.1 Dossier core

Le dossier `core` contient les services principaux utilisés dans l’application.

Exemples :

```text
admin-monitoring-api.service.ts
debt-api.service.ts
match-api.service.ts
member-api.service.ts
my-reservations-api.service.ts
notification-api.service.ts
payment-api.service.ts
penalty-api.service.ts
reservation-service.ts
user-service.ts
```

Ces services permettent de centraliser les appels HTTP vers le backend.

Par exemple :

- `match-api.service.ts` gère les appels liés aux matches ;
- `payment-api.service.ts` gère les paiements ;
- `my-reservations-api.service.ts` récupère les réservations d’un membre ;
- `debt-api.service.ts` gère les dettes ;
- `penalty-api.service.ts` gère les pénalités ;
- `admin-monitoring-api.service.ts` gère les vues administratives liées aux dettes et pénalités.

---

### 5.2 Dossier features

Le dossier `features` contient les pages principales de l’application.

Exemples :

```text
admin/
booking/
debts/
matches/
profile/
```

Chaque fonctionnalité est isolée dans son propre dossier.  
Cela permet d’éviter de mélanger les responsabilités entre les différentes parties de l’application.

Exemples de fonctionnalités :

- gestion des réservations ;
- paiement ;
- consultation des matches ;
- invitations privées ;
- dettes ;
- profil utilisateur ;
- tableaux de bord administrateur.

---

### 5.3 Dossier layout

Le dossier `layout` contient les éléments communs de structure de page :

```text
header
footer
menu
```

Ces composants sont affichés sur plusieurs pages de l’application.

---

### 5.4 Dossier shared

Le dossier `shared` contient les composants réutilisables.

Exemples :

```text
page-header
empty-state
stat-card
site-date-picker
```

Ces composants permettent d’éviter la duplication de code dans les différentes pages.

---

### 5.5 Responsive design

Le responsive design est géré principalement avec Tailwind CSS.

Tailwind permet d’utiliser des classes utilitaires directement dans les templates HTML afin d’adapter l’affichage selon la taille de l’écran.

Exemples de principes utilisés :

```text
grilles responsive
espacements adaptatifs
cartes flexibles
mise en page en colonnes ou en lignes selon l’écran
boutons et sections adaptés aux petits écrans
```

Cela permet d’obtenir une interface plus claire et plus agréable à utiliser sur différents formats d’écran.

---

## 6. Communication frontend-backend

Le frontend communique avec le backend via des appels HTTP REST.

Exemple de flux :

```text
Utilisateur clique sur un bouton
→ Composant Angular
→ Service Angular
→ Endpoint REST Spring Boot
→ Service backend
→ Repository JPA
→ Base de données MySQL
→ Réponse JSON
→ Mise à jour de l’interface
```

Exemple concret pour rejoindre un match public :

```text
Page de détail d’un match
→ MatchApiService
→ POST /api/matches/{id}/join
→ MatchController
→ MatchService
→ MatchParticipantRepository
→ Base de données
```

Le backend renvoie ensuite une réponse JSON contenant les informations de participation.

---

## 7. Architecture du backend

Le backend est organisé en plusieurs couches :

```text
controller
dto
entity
repository
services
services/impls
mapper
exception
config
jobs
```

Cette organisation permet de séparer les responsabilités.

---

### 7.1 Couche Controller

Les controllers exposent les endpoints REST.

Exemples :

```text
MatchController
PaymentController
PrivateInvitationController
MyReservationController
MemberDebtController
PenaltyController
AdminMonitoringController
NightlyMatchRulesController
```

Les controllers reçoivent les requêtes HTTP, appellent les services et retournent des réponses au format JSON.

---

### 7.2 Couche DTO

Les DTO permettent de structurer les données échangées entre le frontend et le backend.

Exemples :

```text
CreateMatchRequestDTO
MatchResponseDTO
JoinPublicMatchRequestDTO
JoinPublicMatchResponseDTO
CreatePaymentRequestDTO
PaymentResponseDTO
MyReservationResponseDTO
MemberDebtResponseDTO
BookingPenaltyResponseDTO
NotificationResponseDTO
```

Les DTO évitent d’exposer directement les entités JPA au frontend.

---

### 7.3 Couche Entity

Les entités représentent les tables de la base de données.

Principales entités :

```text
Site
Court
SiteSchedule
GlobalClosure
SiteClosure
SiteWeeklyClosure
Member
Match
MatchParticipant
Payment
MemberDebt
BookingPenalty
UserNotification
```

Ces entités sont reliées entre elles grâce aux annotations JPA comme `@ManyToOne`, `@OneToOne` et `@JoinColumn`.

Lombok est utilisé dans plusieurs classes afin de réduire le code répétitif, par exemple pour générer automatiquement les getters, setters, constructeurs ou méthodes utilitaires.

---

### 7.4 Couche Repository

Les repositories permettent d’accéder à la base de données.

Exemples :

```text
SiteRepository
CourtRepository
MemberRepository
MatchRepository
MatchParticipantRepository
PaymentRepository
MemberDebtRepository
BookingPenaltyRepository
UserNotificationRepository
```

Ils héritent généralement de `JpaRepository`, ce qui permet d’utiliser des méthodes de recherche, de sauvegarde, de suppression et de mise à jour.

Certaines méthodes utilisent des requêtes JPQL avec `@Query`, notamment lorsqu’il faut charger plusieurs informations liées en même temps.

---

### 7.5 Couche Service

Les services contiennent la logique métier.

Exemples :

```text
MatchService
PaymentService
PrivateInvitationService
MyReservationService
MemberDebtService
PenaltyService
AdminMonitoringService
NightlyMatchRulesService
```

C’est dans cette couche que sont appliquées les règles importantes du projet, comme :

- vérifier si un membre peut réserver ;
- créer un match ;
- empêcher de dépasser quatre joueurs ;
- gérer les invitations privées ;
- confirmer un paiement ;
- créer une dette ;
- appliquer une pénalité ;
- transformer un match privé incomplet en match public.

---

### 7.6 Couche Mapper

Les mappers transforment les entités en DTO.

Exemple :

```text
BookingPenaltyMapper
```

Cette couche permet de garder une séparation claire entre le modèle de persistance et les objets exposés par l’API.

---

### 7.7 Couche Exception

Le backend contient une gestion centralisée des erreurs.

Exemples :

```text
ResourceNotFoundException
GlobalExceptionHandler
```

Cela permet de retourner des réponses d’erreur plus propres au frontend.

Exemple :

```json
{
  "status": 404,
  "error": "Not Found",
  "message": "Member not found"
}
```

---

### 7.8 Jobs et traitements automatiques

Le backend contient un traitement automatique lié aux règles de la veille :

```text
NightlyMatchRulesScheduler
NightlyMatchRulesService
NightlyMatchRulesServiceImpl
```

Ce traitement permet d’appliquer certaines règles métier automatiquement, comme :

- détecter les matches privés incomplets ;
- transformer un match privé incomplet en match public ;
- appliquer une pénalité ;
- créer une dette si nécessaire.

Un endpoint permet aussi de lancer ce traitement manuellement :

```text
POST /api/nightly-rules/run
```

---

## 8. Modèle de données

La base de données contient les tables principales suivantes :

```text
site
court
site_schedule
global_closure
site_closure
site_weekly_closure
member
padel_match
match_participant
payment
member_debt
booking_penalty
user_notification
```

### 8.1 Sites et terrains

Un site représente un centre de padel.

Un site possède plusieurs terrains.  
Chaque terrain appartient à un seul site.

Dans les données de test :

```text
Site 1 : Court 24 Arena — 10 terrains
Site 2 : PlayZone Padel — 7 terrains
Site 3 : Padel Factory — 13 terrains
```

---

### 8.2 Membres

La table `member` représente les utilisateurs de l’application.

Elle contient notamment :

```text
matricule
first_name
last_name
email
phone
city
level
member_type
member_role
site_id
blocked_until
active
```

Le champ `member_type` distingue :

```text
GLOBAL
SITE
FREE
```

Le champ `member_role` distingue :

```text
USER
ADMIN_SITE
ADMIN_GLOBAL
```

Dans cette version, les rôles et les types de membres sont donc stockés directement dans la table `member`.

---

### 8.3 Matches

La table `padel_match` représente les matches créés.

Elle contient notamment :

```text
court_id
organizer_member_id
start_datetime
end_datetime
visibility
status
total_price
created_at
became_public_at
```

Un match peut être :

```text
PUBLIC
PRIVATE
```

Un match est toujours lié à un terrain et à un organisateur.

---

### 8.4 Participations

La table `match_participant` représente l’inscription d’un membre à un match.

Elle contient notamment :

```text
match_id
member_id
role
status
amount_due
amount_paid
invited_by_organizer
joined_at
```

Un match peut contenir au maximum quatre joueurs :

```text
1 organisateur + 3 participants = 4 joueurs
```

Cette règle est contrôlée dans la logique métier du backend.

---

### 8.5 Paiements

La table `payment` stocke les paiements.

Elle contient notamment :

```text
match_id
member_id
match_participant_id
payment_type
payment_status
amount
paid_at
external_reference
created_at
```

Le paiement permet de confirmer une participation.

---

### 8.6 Dettes

La table `member_debt` permet de stocker les montants encore dus par un membre.

Elle est utilisée notamment lorsqu’un organisateur doit payer un solde restant.

---

### 8.7 Pénalités

La table `booking_penalty` représente les pénalités appliquées à un membre.

Elle contient notamment :

```text
member_id
match_id
reason
start_date
end_date
active
created_at
```

---

### 8.8 Notifications

La table `user_notification` stocke les notifications envoyées aux membres.

Elle permet notamment d’informer un membre lorsqu’il reçoit une invitation à un match privé.

---

## 9. Principaux endpoints REST

### 9.1 Sites et terrains

```text
GET /api/sites
GET /api/sites/{code}/courts
GET /api/courts/site/{siteId}
GET /api/sites/{siteId}/availability
GET /api/sites/{siteId}/calendar
```

### 9.2 Matches

```text
POST /api/matches
POST /api/matches/{id}/join
GET /api/matches/public
GET /api/matches/{id}
GET /api/matches/{id}/detail
GET /api/matches/court/{courtId}
```

### 9.3 Paiements

```text
POST /api/payments/participation
PATCH /api/payments/{paymentId}/pay
```

### 9.4 Réservations

```text
GET /api/my-reservations/{matricule}
POST /api/my-reservations/{matchId}/cancel
```

### 9.5 Invitations privées

```text
POST /api/matches/{matchId}/private-invitations
POST /api/matches/{matchId}/private-invitations/accept
```

### 9.6 Notifications

```text
GET /api/notifications/member/{matricule}
POST /api/notifications/{notificationId}/read
```

### 9.7 Dettes

```text
GET /api/debts/member/{matricule}
POST /api/debts/{debtId}/pay
```

### 9.8 Pénalités

```text
GET /api/penalties/member/{matricule}
POST /api/penalties
POST /api/penalties/one-week
```

### 9.9 Statistiques

```text
GET /api/stats/global
GET /api/stats/site/{siteId}
```

### 9.10 Règles automatiques

```text
POST /api/nightly-rules/run
```

---

## 10. Règles métier principales

### 10.1 Types de membres

Le système distingue trois types de membres :

```text
GLOBAL
SITE
FREE
```

Un membre global peut réserver sur tous les sites avec le délai le plus large.  
Un membre de site est rattaché à un site précis.  
Un membre libre dispose d’un délai de réservation plus limité.

Ces règles sont appliquées côté backend lors de la création d’un match.

---

### 10.2 Rôles

Le système distingue trois rôles :

```text
USER
ADMIN_SITE
ADMIN_GLOBAL
```

Un utilisateur classique peut réserver et participer à des matches.  
Un administrateur de site peut consulter les données liées à son site.  
Un administrateur global peut accéder aux données de l’ensemble des sites.

---

### 10.3 Limite de joueurs

Un match de padel est limité à quatre joueurs maximum.

Le backend empêche un cinquième joueur de rejoindre le match.

---

### 10.4 Paiement

Lorsqu’un membre rejoint un match, sa participation est d’abord en attente de paiement.

Après paiement, la participation passe au statut confirmé.

---

### 10.5 Match privé

Un match privé permet à l’organisateur d’envoyer des invitations à d’autres membres.

Les membres invités reçoivent une notification, acceptent l’invitation, puis paient leur participation.

---

### 10.6 Pénalité et dette

Si un match privé n’est pas complet à la veille du match, un traitement automatique peut appliquer une pénalité et générer une dette si nécessaire.

---

## 11. Sécurité et contrôle d’accès

Dans cette version du projet, l’identification se fait principalement à partir du matricule du membre.

Les droits sont contrôlés à l’aide du champ `member_role`.

Les rôles disponibles sont :

```text
USER
ADMIN_SITE
ADMIN_GLOBAL
```

Le backend peut ainsi distinguer les actions accessibles à un membre classique, à un administrateur de site ou à un administrateur global.

---

## 12. Gestion des erreurs

Le backend retourne des réponses d’erreur structurées.

Exemples de cas gérés :

- membre introuvable ;
- match introuvable ;
- terrain introuvable ;
- match complet ;
- participation déjà existante ;
- paiement invalide ;
- accès non autorisé à certaines actions métier.

Les erreurs sont traitées par un gestionnaire global d’exceptions afin de produire des réponses plus lisibles.

---

## 13. Tests

### 13.1 Tests backend

Les tests backend se lancent avec :

```powershell
.\mvnw.cmd clean test
```

Ils permettent de vérifier :

- les controllers ;
- les services ;
- certaines règles métier ;
- les réponses attendues de l’API.

---

### 13.2 Tests frontend

Les tests frontend se lancent avec :

```powershell
npm test -- --watch=false
```

Le build frontend se lance avec :

```powershell
npm run build
```

Ces commandes permettent de vérifier que l’application Angular compile correctement et que les tests unitaires passent.

---

## 14. Documentation API

La documentation de l’API est disponible via Swagger :

```text
http://localhost:8080/swagger-ui/index.html
```

Swagger permet de visualiser et de tester les endpoints REST du backend.

---

## 15. Choix d’architecture

Les principaux choix d’architecture sont les suivants :

- séparation frontend/backend ;
- frontend de type SPA avec Angular ;
- architecture frontend orientée composants ;
- organisation frontend par fonctionnalités ;
- utilisation de Tailwind CSS pour le design et le responsive ;
- backend en architecture en couches ;
- API REST pour la communication entre Angular et Spring Boot ;
- base de données MySQL lancée avec Docker ;
- utilisation de Spring Data JPA et Hibernate pour la persistance ;
- utilisation de Lombok pour réduire le code répétitif dans les classes Java ;
- utilisation de DTO pour éviter d’exposer directement les entités JPA ;
- centralisation de la logique métier dans les services ;
- utilisation de repositories JPA pour l’accès aux données ;
- documentation API via Swagger / OpenAPI ;
- tests backend et frontend automatisés.

Ces choix permettent de rendre le projet plus lisible, plus maintenable et plus facile à tester.

Le frontend est organisé pour faciliter l’évolution de l’interface utilisateur et l’ajout de nouvelles pages. Tailwind CSS permet d’obtenir une interface plus cohérente et responsive.

Le backend est organisé en couches afin de séparer les responsabilités entre les controllers, les services, les repositories, les DTO et les entités. Lombok permet de simplifier les classes Java en évitant d’écrire manuellement certains getters, setters ou constructeurs.

---

## 16. Limites et améliorations possibles

Certaines améliorations pourraient être ajoutées dans une version future :

- ajout d’une authentification complète avec JWT ;
- gestion plus avancée des permissions ;
- interface d’administration plus complète ;



---

## 17. Conclusion

L’architecture de Padel Booking repose sur une séparation claire entre le frontend Angular, le backend Spring Boot et la base de données MySQL.

Le frontend utilise une architecture de type **Single Page Application**, orientée composants et organisée par fonctionnalités. Cette organisation permet de structurer clairement les pages, les composants réutilisables, les services et les appels API.

L’utilisation de **Tailwind CSS** côté frontend facilite la création d’une interface responsive, adaptée à différents formats d’écran.

Le backend utilise une architecture **en couches**, organisée autour des controllers, services, repositories, DTO et entités JPA. Cette structure permet de séparer les responsabilités et de centraliser la logique métier dans les services.

L’utilisation de **Lombok** côté backend permet de réduire le code répétitif dans les classes Java, notamment pour les getters, setters, constructeurs et méthodes utilitaires.

Le frontend permet aux utilisateurs d’interagir avec l’application. Le backend centralise les règles métier et expose une API REST documentée avec Swagger. La base de données garantit la persistance et la cohérence des informations.

Cette architecture permet de gérer les principales fonctionnalités attendues : gestion des sites, terrains, membres, matches publics et privés, paiements, invitations, notifications, dettes, pénalités et statistiques administratives.