package com.careercrack.careercrack.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.application.JobApplication;
import com.careercrack.careercrack.application.JobApplicationRepository;
import com.careercrack.careercrack.application.dto.ApplicationDocumentsRequest;
import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ConflictException;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.common.StorageException;
import com.careercrack.careercrack.document.dto.DocumentResponse;
import com.careercrack.careercrack.document.dto.DocumentUploadRequest;
import com.careercrack.careercrack.document.dto.UpdateDocumentRequest;
import com.careercrack.careercrack.user.User;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mapstruct.factory.Mappers;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionSynchronizationUtils;

@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
@MockitoSettings(strictness = Strictness.LENIENT)
class DocumentServiceTest {

    private static final byte[] PDF = "%PDF-1.7\n1 0 obj".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] DOC = {
        (byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0, (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1, 0, 0
    };
    private static final byte[] ZIP = {'P', 'K', 3, 4, 0, 0, 0, 0};
    private static final byte[] PROGRAM = {'M', 'Z', (byte) 0x90, 0, 3, 0, 0, 0};

    @Mock
    private DocumentRepository documentRepository;

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private FileStorageService storage;

    @Mock
    private CurrentUserService currentUserService;

    private StorageProperties properties;
    private DocumentService service;
    private User user;

    @BeforeEach
    void setUp() {
        user = new User();
        user.setId(7L);
        when(currentUserService.getCurrentUser()).thenReturn(user);
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(storage.store(any(InputStream.class))).thenReturn("key-1");
        when(documentRepository.saveAndFlush(any(Document.class))).thenAnswer(invocation -> invocation.getArgument(0));

        properties = new StorageProperties();
        service = new DocumentService(
                documentRepository,
                applicationRepository,
                storage,
                Mappers.getMapper(DocumentMapper.class),
                properties,
                currentUserService);
    }

    // ---- helpers ----

    private static DocumentUploadRequest upload(String fileName, byte[] content, DocumentType type, String name) {
        return upload(fileName, "application/octet-stream", content, type, name);
    }

    private static DocumentUploadRequest upload(
            String fileName, String browserContentType, byte[] content, DocumentType type, String name) {
        DocumentUploadRequest request = new DocumentUploadRequest();
        request.setFile(new MockMultipartFile("file", fileName, browserContentType, content));
        request.setDocType(type);
        request.setName(name);
        return request;
    }

    private static Document document(Long id, DocumentType type, String name, int version) {
        Document document = new Document();
        document.setId(id);
        document.setDocType(type);
        document.setName(name);
        document.setVersion(version);
        document.setFileName(name + ".pdf");
        document.setContentType("application/pdf");
        document.setFileSize(1234L);
        document.setStorageKey("key-" + id);
        return document;
    }

    private Document owned(Document document) {
        when(documentRepository.findByIdAndUser_Id(document.getId(), 7L)).thenReturn(Optional.of(document));
        return document;
    }

    private Document savedDocument() {
        ArgumentCaptor<Document> saved = ArgumentCaptor.forClass(Document.class);
        verify(documentRepository).saveAndFlush(saved.capture());
        return saved.getValue();
    }

    private static ApplicationDocumentsRequest ids(Long... values) {
        ApplicationDocumentsRequest request = new ApplicationDocumentsRequest();
        request.setDocumentIds(Set.of(values));
        return request;
    }

    // ---- upload ----

    @Test
    void uploadStoresTheFileSavesItsDetailsAndStartsAtVersionOne() {
        DocumentResponse response = service.upload(upload("resume.pdf", PDF, DocumentType.RESUME, "  Backend resume "));

        Document saved = savedDocument();
        assertThat(saved.getUser()).isSameAs(user);
        assertThat(saved.getDocType()).isEqualTo(DocumentType.RESUME);
        assertThat(saved.getName()).isEqualTo("Backend resume");
        assertThat(saved.getVersion()).isEqualTo(1);
        assertThat(saved.getFileName()).isEqualTo("resume.pdf");
        assertThat(saved.getContentType()).isEqualTo("application/pdf");
        assertThat(saved.getFileSize()).isEqualTo((long) PDF.length);
        assertThat(saved.getStorageKey()).isEqualTo("key-1");
        assertThat(response.getName()).isEqualTo("Backend resume");
        assertThat(response.getVersion()).isEqualTo(1);
    }

    @Test
    void uploadingUnderAnExistingNameMakesTheNextVersion() {
        when(documentRepository.findMaxVersion(7L, DocumentType.RESUME, "Backend resume"))
                .thenReturn(2);

        service.upload(upload("resume.pdf", PDF, DocumentType.RESUME, "Backend resume"));

        assertThat(savedDocument().getVersion()).isEqualTo(3);
    }

    @Test
    void uploadTrustsTheContentAndNotTheBrowsersContentType() {
        service.upload(upload("resume.pdf", "text/html", PDF, DocumentType.RESUME, "Backend resume"));

        assertThat(savedDocument().getContentType()).isEqualTo("application/pdf");
    }

    @Test
    void uploadAcceptsAnOldWordFileBySignature() {
        service.upload(upload("letter.doc", DOC, DocumentType.COVER_LETTER, "Acme letter"));

        assertThat(savedDocument().getContentType()).isEqualTo("application/msword");
    }

    @Test
    void uploadAcceptsAZipBasedWordFileBySignature() {
        service.upload(upload("letter.docx", ZIP, DocumentType.COVER_LETTER, "Acme letter"));

        assertThat(savedDocument().getContentType())
                .isEqualTo("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    @Test
    void uploadRefusesAProgramRenamedToPdf() {
        assertThatThrownBy(() -> service.upload(upload("resume.pdf", PROGRAM, DocumentType.RESUME, "Backend resume")))
                .isInstanceOf(BadRequestException.class);
        verify(storage, never()).store(any(InputStream.class));
    }

    @Test
    void uploadRefusesAPdfRenamedToDocx() {
        assertThatThrownBy(() -> service.upload(upload("resume.docx", PDF, DocumentType.RESUME, "Backend resume")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining(".docx");
        verify(storage, never()).store(any(InputStream.class));
    }

    @Test
    void uploadRefusesAnExtensionThatIsNotAllowed() {
        byte[] text = "hello world".getBytes(StandardCharsets.US_ASCII);

        assertThatThrownBy(() -> service.upload(upload("notes.txt", text, DocumentType.OTHER, "Notes")))
                .isInstanceOf(BadRequestException.class);
        verify(storage, never()).store(any(InputStream.class));
    }

    @Test
    void uploadKeepsOnlyTheLastPartOfTheFileName() {
        service.upload(upload("..\\..\\evil/resume.pdf", PDF, DocumentType.RESUME, "Backend resume"));

        assertThat(savedDocument().getFileName()).isEqualTo("resume.pdf");
    }

    @Test
    void uploadRefusesWhenTheUserHasReachedTheLimit() {
        when(documentRepository.countByUser_Id(7L)).thenReturn((long) properties.getMaxDocumentsPerUser());

        assertThatThrownBy(() -> service.upload(upload("resume.pdf", PDF, DocumentType.RESUME, "Backend resume")))
                .isInstanceOf(ConflictException.class);
        verify(storage, never()).store(any(InputStream.class));
    }

    @Test
    void uploadRemovesTheStoredFileWhenTheDatabaseRefusesTheRow() {
        when(documentRepository.saveAndFlush(any(Document.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"));

        assertThatThrownBy(() -> service.upload(upload("resume.pdf", PDF, DocumentType.RESUME, "Backend resume")))
                .isInstanceOf(DataIntegrityViolationException.class);
        verify(storage).delete("key-1");
    }

    // ---- update ----

    @Test
    void updateRenamesAndSavesTheNotes() {
        Document existing = owned(document(11L, DocumentType.RESUME, "Resume", 2));
        UpdateDocumentRequest request = new UpdateDocumentRequest();
        request.setName("  Backend resume ");
        request.setNotes("  shorter summary ");

        DocumentResponse response = service.update(11L, request);

        assertThat(existing.getName()).isEqualTo("Backend resume");
        assertThat(existing.getNotes()).isEqualTo("shorter summary");
        assertThat(existing.getVersion()).isEqualTo(2);
        assertThat(response.getName()).isEqualTo("Backend resume");
    }

    @Test
    void updateRefusesANameWhereTheSameVersionAlreadyExists() {
        owned(document(11L, DocumentType.RESUME, "Resume", 2));
        when(documentRepository.existsByUser_IdAndDocTypeAndNameAndVersion(
                        7L, DocumentType.RESUME, "Backend resume", 2))
                .thenReturn(true);
        UpdateDocumentRequest request = new UpdateDocumentRequest();
        request.setName("Backend resume");

        assertThatThrownBy(() -> service.update(11L, request)).isInstanceOf(ConflictException.class);
        verify(documentRepository, never()).saveAndFlush(any(Document.class));
    }

    @Test
    void updateThatKeepsTheNameSkipsTheClashCheck() {
        owned(document(11L, DocumentType.RESUME, "Resume", 2));
        UpdateDocumentRequest request = new UpdateDocumentRequest();
        request.setName("Resume");
        request.setNotes("new notes");

        service.update(11L, request);

        verify(documentRepository, never())
                .existsByUser_IdAndDocTypeAndNameAndVersion(
                        anyLong(), any(DocumentType.class), any(String.class), any(Integer.class));
    }

    @Test
    void updateRefusesSomeoneElsesDocument() {
        UpdateDocumentRequest request = new UpdateDocumentRequest();
        request.setName("Resume");

        assertThatThrownBy(() -> service.update(99L, request)).isInstanceOf(ResourceNotFoundException.class);
    }

    // ---- delete ----

    @Test
    void deleteRefusesAVersionThatIsAttachedToAnApplication() {
        owned(document(11L, DocumentType.RESUME, "Resume", 2));
        when(applicationRepository.existsByDocuments_Id(11L)).thenReturn(true);

        assertThatThrownBy(() -> service.delete(11L)).isInstanceOf(ConflictException.class);
        verify(documentRepository, never()).delete(any(Document.class));
        verify(storage, never()).delete(any(String.class));
    }

    @Test
    void deleteRemovesTheRowAndTheFile() {
        Document existing = owned(document(11L, DocumentType.RESUME, "Resume", 2));

        service.delete(11L);

        verify(documentRepository).delete(existing);
        verify(storage).delete("key-11");
    }

    @Test
    void theFilesOfAUserGoOnlyOnceTheDeletionIsSavedEvenIfOneOfThemCannot(CapturedOutput output) {
        when(documentRepository.findStorageKeys(7L)).thenReturn(List.of("key-1", "key-2"));
        doThrow(new StorageException("unreachable", null)).when(storage).delete("key-1");

        TransactionSynchronizationManager.initSynchronization();
        try {
            service.deleteFilesAfterCommit(7L);
            verify(storage, never()).delete(any(String.class));
            TransactionSynchronizationUtils.invokeAfterCommit(TransactionSynchronizationManager.getSynchronizations());
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }

        verify(storage).delete("key-2");
        assertThat(output.getAll()).contains("Could not delete the stored file key-1");
    }

    @Test
    void deleteRefusesSomeoneElsesDocument() {
        assertThatThrownBy(() -> service.delete(99L)).isInstanceOf(ResourceNotFoundException.class);
        verify(storage, never()).delete(any(String.class));
    }

    // ---- read and download ----

    @Test
    void getReturnsTheDocument() {
        owned(document(11L, DocumentType.RESUME, "Resume", 2));

        assertThat(service.get(11L).getName()).isEqualTo("Resume");
    }

    @Test
    void getRefusesSomeoneElsesDocument() {
        assertThatThrownBy(() -> service.get(99L)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void downloadOpensTheStoredFileWithItsDetails() throws IOException {
        owned(document(11L, DocumentType.RESUME, "Resume", 2));
        when(storage.open("key-11")).thenReturn(new ByteArrayInputStream(PDF));

        DocumentDownload download = service.download(11L);

        assertThat(download.fileName()).isEqualTo("Resume.pdf");
        assertThat(download.contentType()).isEqualTo("application/pdf");
        assertThat(download.fileSize()).isEqualTo(1234L);
        try (InputStream content = download.content()) {
            assertThat(content.readAllBytes()).isEqualTo(PDF);
        }
    }

    @Test
    void downloadRefusesSomeoneElsesDocument() {
        assertThatThrownBy(() -> service.download(99L)).isInstanceOf(ResourceNotFoundException.class);
        verify(storage, never()).open(any(String.class));
    }

    @Test
    void listWithoutATypeReturnsEverything() {
        when(documentRepository.findAllByUser_IdOrderByDocTypeAscNameAscVersionDesc(7L))
                .thenReturn(List.of(
                        document(11L, DocumentType.RESUME, "Resume", 2),
                        document(12L, DocumentType.COVER_LETTER, "Letter", 1)));

        assertThat(service.list(null)).extracting(DocumentResponse::getName).containsExactly("Resume", "Letter");
    }

    @Test
    void listWithATypeAsksForThatTypeOnly() {
        when(documentRepository.findAllByUser_IdAndDocTypeOrderByNameAscVersionDesc(7L, DocumentType.RESUME))
                .thenReturn(List.of(document(11L, DocumentType.RESUME, "Resume", 2)));

        assertThat(service.list(DocumentType.RESUME))
                .extracting(DocumentResponse::getName)
                .containsExactly("Resume");
        verify(documentRepository, never()).findAllByUser_IdOrderByDocTypeAscNameAscVersionDesc(anyLong());
    }

    // ---- attaching to an application ----

    private JobApplication application() {
        JobApplication application = new JobApplication();
        application.setId(5L);
        when(applicationRepository.findWithDetailsByIdAndUser_Id(5L, 7L)).thenReturn(Optional.of(application));
        return application;
    }

    @Test
    void attachingReplacesTheDocumentsAndReturnsThemResumeFirst() {
        JobApplication application = application();
        Document old = document(10L, DocumentType.RESUME, "Old resume", 1);
        application.getDocuments().add(old);
        Document resume = document(11L, DocumentType.RESUME, "Backend resume", 3);
        Document letter = document(12L, DocumentType.COVER_LETTER, "Acme letter", 1);
        when(documentRepository.findAllByIdInAndUser_Id(Set.of(11L, 12L), 7L)).thenReturn(List.of(letter, resume));

        List<DocumentResponse> result = service.setApplicationDocuments(5L, ids(11L, 12L));

        assertThat(application.getDocuments()).containsExactlyInAnyOrder(resume, letter);
        assertThat(result).extracting(DocumentResponse::getName).containsExactly("Backend resume", "Acme letter");
    }

    @Test
    void attachingRefusesADocumentThatIsNotTheirsAndChangesNothing() {
        JobApplication application = application();
        Document old = document(10L, DocumentType.RESUME, "Old resume", 1);
        application.getDocuments().add(old);
        // two were asked for, only one belongs to this user
        when(documentRepository.findAllByIdInAndUser_Id(Set.of(11L, 12L), 7L))
                .thenReturn(List.of(document(11L, DocumentType.RESUME, "Backend resume", 3)));

        assertThatThrownBy(() -> service.setApplicationDocuments(5L, ids(11L, 12L)))
                .isInstanceOf(ResourceNotFoundException.class);

        assertThat(application.getDocuments()).containsExactly(old);
        verify(applicationRepository, never()).saveAndFlush(any(JobApplication.class));
    }

    @Test
    void attachingRefusesTwoResumes() {
        application();
        when(documentRepository.findAllByIdInAndUser_Id(Set.of(11L, 13L), 7L))
                .thenReturn(List.of(
                        document(11L, DocumentType.RESUME, "Backend resume", 3),
                        document(13L, DocumentType.RESUME, "Backend resume", 2)));

        assertThatThrownBy(() -> service.setApplicationDocuments(5L, ids(11L, 13L)))
                .isInstanceOf(BadRequestException.class);
        verify(applicationRepository, never()).saveAndFlush(any(JobApplication.class));
    }

    @Test
    void attachingRefusesTwoCoverLetters() {
        application();
        when(documentRepository.findAllByIdInAndUser_Id(Set.of(12L, 14L), 7L))
                .thenReturn(List.of(
                        document(12L, DocumentType.COVER_LETTER, "Acme letter", 1),
                        document(14L, DocumentType.COVER_LETTER, "Other letter", 1)));

        assertThatThrownBy(() -> service.setApplicationDocuments(5L, ids(12L, 14L)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void attachingAnEmptyListDetachesEverythingWithoutAQuery() {
        JobApplication application = application();
        application.getDocuments().add(document(10L, DocumentType.RESUME, "Old resume", 1));

        List<DocumentResponse> result = service.setApplicationDocuments(5L, ids());

        assertThat(application.getDocuments()).isEmpty();
        assertThat(result).isEmpty();
        verify(documentRepository, never()).findAllByIdInAndUser_Id(anyCollection(), anyLong());
    }

    @Test
    void attachingRefusesSomeoneElsesApplication() {
        when(applicationRepository.findWithDetailsByIdAndUser_Id(6L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.setApplicationDocuments(6L, ids(11L)))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
